const mongoose = require("mongoose");
const User = require("../models/User");
const AdminGuard = require("../models/AdminGuard");
const { logAdminActivity } = require("./adminActivityController");

const ROLES = ["buyer", "seller", "admin", "agent"];
const STATUSES = ["active", "suspended"];
const USER_FIELDS = "name email phone city role accountStatus lastLoginAt createdAt";

const parsePagination = (query) => {
    const page = Number.parseInt(query.page, 10) || 1;
    const limit = Number.parseInt(query.limit, 10) || 10;

    if (page < 1 || limit < 1 || limit > 100) {
        return null;
    }

    return { page, limit };
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

exports.getAdminUsers = async (req, res) => {
    try {
        const pagination = parsePagination(req.query);
        if (!pagination) {
            return res.status(400).json({
                success: false,
                message: "Page must be positive and limit must be between 1 and 100."
            });
        }

        const role = String(req.query.role || "").trim().toLowerCase();
        if (role && role !== "all" && !ROLES.includes(role)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user role filter."
            });
        }

        const filter = {};
        if (role && role !== "all") {
            filter.role = role;
        }

        const search = String(req.query.search || "").trim().slice(0, 100);
        if (search) {
            const expression = new RegExp(escapeRegex(search), "i");
            filter.$or = [
                { name: expression },
                { email: expression },
                { phone: expression },
                { city: expression }
            ];
        }

        const { page, limit } = pagination;
        const [users, total] = await Promise.all([
            User.find(filter)
                .select(USER_FIELDS)
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            User.countDocuments(filter)
        ]);

        return res.json({
            success: true,
            users,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit)
            }
        });
    } catch (error) {
        console.error("Admin user listing failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load users."
        });
    }
};

exports.updateAdminUserStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const status = String((req.body || {}).status || "").trim().toLowerCase();

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID."
            });
        }

        if (!STATUSES.includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Status must be active or suspended."
            });
        }

        if (String(req.user._id).toLowerCase() === id.toLowerCase()) {
            return res.status(400).json({
                success: false,
                message: "You cannot change your own account status."
            });
        }
target = await User.findById(id).select("role accountStatus").lean();
        if (!target) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        if (target.accountStatus === status) {
            return res.status(400).json({
                success: false,
                message: `User account is already ${status}.`
            });
        }

        // Suspending an admin requires a transaction so the last-active-admin
        // check cannot race with a concurrent suspension.
        if (target.role === "admin" && status === "suspended") {
            const session = await mongoose.startSession();
            try {
                let result;
                await session.withTransaction(async () => {
                    // Touch the shared guard doc: concurrent transactions write-conflict
                    // on it, forcing serialization of the active-admin count check.
                    await AdminGuard.findByIdAndUpdate(
                        "active-admins",
                        { $inc: { version: 1 } },
                        { upsert: true, session }
                    );

                    const otherActiveAdmins = await User.countDocuments(
                        {
                            role: "admin",
                            accountStatus: "active",
                            _id: { $ne: target._id }
                        },
                        { session }
                    );

                    if (otherActiveAdmins === 0) {
                        const error = new Error("LAST_ACTIVE_ADMIN");
                        error.code = "LAST_ACTIVE_ADMIN";
                        throw error;
                    }

                    result = await User.findByIdAndUpdate(
                        id,
                        { $set: { accountStatus: status } },
                        { returnDocument: "after", runValidators: true, session }
                    )
                        .select(USER_FIELDS)
                        .lean();
                });

                await logAdminActivity({
                    actor: req.user._id,
                    action: "admin_deactivated",
                    targetUser: id,
                    targetEmail: result?.email || "",
                    details: `Admin account suspended: ${result?.name || ""}`
                });

                return res.json({
                    success: true,
                    message: "User account suspended.",
                    user: result
                });
            } catch (txnError) {
                if (txnError.code === "LAST_ACTIVE_ADMIN" || txnError.code === 112) {
                    return res.status(400).json({
                        success: false,
                        message: "Cannot deactivate the last active admin account."
                    });
                }
                // Transient transaction errors (e.g. write conflict) — retry once.
                if (["TransientTransactionError", "UnknownTransactionCommitResult"].includes(txnError.errorLabels?.[0]) || txnError.hasErrorLabel?.("TransientTransactionError")) {
                    return res.status(409).json({
                        success: false,
                        message: "Another admin status change is in progress. Please retry."
                    });
                }
                throw txnError;
            } finally {
                await session.endSession();
            }
        }

        const user = await User.findByIdAndUpdate(
            id,
            { $set: { accountStatus: status } },
            { new: true, runValidators: true }
        )
            .select(USER_FIELDS)
            .lean();

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found."
            });
        }

        if (user.role === "admin") {
            await logAdminActivity({
                actor: req.user._id,
                action: status === "active" ? "admin_activated" : "admin_deactivated",
                targetUser: user._id,
                targetEmail: user.email,
                details: `Admin account ${status === "active" ? "activated" : "suspended"}: ${user.name}`
            });
        }

        return res.json({
            success: true,
            message: `User account ${status === "active" ? "activated" : "suspended"}.`,
            user
        });
    } catch (error) {
        console.error("Admin user status update failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to update user status."
        });
    }
};
