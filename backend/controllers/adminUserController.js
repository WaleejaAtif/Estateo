const mongoose = require("mongoose");
const User = require("../models/User");
const AdminGuard = require("../models/AdminGuard");
const Property = require("../models/Property");
const Favorite = require("../models/Favorite");
const AgentChangeRequest = require("../models/AgentChangeRequest");
const { logAdminActivity } = require("./adminActivityController");

const ROLES = ["buyer", "seller", "admin", "agent", "super_admin"];
const MANAGEABLE_USER_ROLES = ["buyer", "seller", "admin"];
const ADMIN_ROLES = ["admin", "super_admin"];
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
            if (ADMIN_ROLES.includes(role) && req.user.role !== "super_admin") {
                return res.status(403).json({
                    success: false,
                    message: "Only a super admin can view admin accounts."
                });
            }
            filter.role = role;
        } else if (req.user.role !== "super_admin") {
            filter.role = { $nin: ADMIN_ROLES };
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
        const target = await User.findById(id).select("role accountStatus").lean();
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
        if (ADMIN_ROLES.includes(target.role) && req.user.role !== "super_admin") {
            return res.status(403).json({
                success: false,
                message: "Only a super admin can change an admin account."
            });
        }

        if (ADMIN_ROLES.includes(target.role) && status === "suspended") {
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
                            role: { $in: ADMIN_ROLES },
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

        if (ADMIN_ROLES.includes(user.role)) {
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

const normalizeUserPayload = (body = {}) => {
    const payload = {};
    const fields = ["name", "email", "phone", "whatsapp", "cnic", "city"];
    fields.forEach((field) => {
        if (body[field] !== undefined) {
            payload[field] = typeof body[field] === "string"
                ? body[field].trim()
                : body[field];
        }
    });
    if (body.role !== undefined) {
        payload.role = String(body.role || "").trim().toLowerCase();
    }
    if (body.accountStatus !== undefined) {
        payload.accountStatus = String(body.accountStatus || "").trim().toLowerCase();
    }
    if (body.password) {
        payload.password = String(body.password);
    }
    return payload;
};

const validateManageablePayload = (payload, { requirePassword = false } = {}) => {
    if (payload.name !== undefined && (payload.name.length < 2 || payload.name.length > 50)) {
        return "Name must be between 2 and 50 characters.";
    }
    if (payload.email !== undefined && !/^\S+@\S+\.\S+$/.test(payload.email)) {
        return "Enter a valid email address.";
    }
    if (payload.phone !== undefined && payload.phone.replace(/\D/g, "").length < 7) {
        return "Enter a valid phone number.";
    }
    if (payload.role !== undefined && !MANAGEABLE_USER_ROLES.includes(payload.role)) {
        return "Super admin user management is limited to buyer, seller, and admin accounts.";
    }
    if (payload.accountStatus !== undefined && !STATUSES.includes(payload.accountStatus)) {
        return "Account status must be active or suspended.";
    }
    if (payload.password !== undefined) {
        if (payload.password.length < 8 || payload.password.length > 128) {
            return "Password must be between 8 and 128 characters.";
        }
        if (!/[A-Za-z]/.test(payload.password) || !/[0-9]/.test(payload.password)) {
            return "Password must contain at least one letter and one number.";
        }
    }
    if (requirePassword && !payload.password) {
        return "Password is required.";
    }
    return "";
};

exports.createSuperUser = async (req, res) => {
    try {
        const payload = normalizeUserPayload(req.body || {});
        const validationError = validateManageablePayload(payload, { requirePassword: true });
        if (validationError) {
            return res.status(400).json({ success: false, message: validationError });
        }
        if (!payload.name || !payload.email || !payload.phone || !payload.role) {
            return res.status(400).json({
                success: false,
                message: "Name, email, phone, role, and password are required."
            });
        }

        const existing = await User.findOne({ email: payload.email }).select("_id").lean();
        if (existing) {
            return res.status(409).json({
                success: false,
                message: "A user with this email already exists."
            });
        }

        const user = await User.create({
            name: payload.name,
            email: payload.email,
            phone: payload.phone,
            whatsapp: payload.whatsapp || "",
            cnic: payload.cnic || undefined,
            city: payload.city || "",
            password: payload.password,
            role: payload.role,
            accountStatus: "active",
            isEmailVerified: true
        });

        await logAdminActivity({
            actor: req.user._id,
            action: "user_created",
            targetUser: user._id,
            targetEmail: user.email,
            details: `${payload.role} account created: ${user.name}`
        });

        return res.status(201).json({
            success: true,
            message: "User account created.",
            user: {
                _id: user._id,
                name: user.name,
                email: user.email,
                phone: user.phone,
                city: user.city,
                role: user.role,
                accountStatus: user.accountStatus,
                createdAt: user.createdAt
            }
        });
    } catch (error) {
        console.error("Super admin user creation failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to create the user account."
        });
    }
};

exports.updateSuperUser = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ success: false, message: "Invalid user ID." });
        }

        const target = await User.findById(id);
        if (!target) {
            return res.status(404).json({ success: false, message: "User not found." });
        }
        if (!MANAGEABLE_USER_ROLES.includes(target.role)) {
            return res.status(403).json({
                success: false,
                message: "Only buyer, seller, and admin accounts can be managed here."
            });
        }

        const payload = normalizeUserPayload(req.body || {});
        const validationError = validateManageablePayload(payload);
        if (validationError) {
            return res.status(400).json({ success: false, message: validationError });
        }
        if (Object.keys(payload).length === 0) {
            return res.status(400).json({ success: false, message: "No updates provided." });
        }

        if (payload.email && payload.email !== target.email) {
            const existing = await User.findOne({ email: payload.email, _id: { $ne: target._id } })
                .select("_id")
                .lean();
            if (existing) {
                return res.status(409).json({
                    success: false,
                    message: "A user with this email already exists."
                });
            }
        }

        if (target.role === "seller" && payload.role === "buyer") {
            const propertyCount = await Property.countDocuments({ seller: target._id });
            if (propertyCount > 0) {
                return res.status(409).json({
                    success: false,
                    message: "This seller still has property listings and cannot be converted to a buyer."
                });
            }
        }

        ["name", "email", "phone", "whatsapp", "cnic", "city", "role", "accountStatus"].forEach((field) => {
            if (payload[field] !== undefined) {
                target[field] = payload[field];
            }
        });
        if (payload.password) {
            target.password = payload.password;
        }

        await target.save();

        await logAdminActivity({
            actor: req.user._id,
            action: "user_updated",
            targetUser: target._id,
            targetEmail: target.email,
            details: `User account updated: ${target.name}`
        });

        return res.json({
            success: true,
            message: "User account updated.",
            user: {
                _id: target._id,
                name: target.name,
                email: target.email,
                phone: target.phone,
                city: target.city,
                role: target.role,
                accountStatus: target.accountStatus,
                createdAt: target.createdAt
            }
        });
    } catch (error) {
        console.error("Super admin user update failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to update the user account."
        });
    }
};

exports.deleteSuperUser = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ success: false, message: "Invalid user ID." });
        }
        if (String(req.user._id) === String(id)) {
            return res.status(400).json({ success: false, message: "You cannot delete your own account." });
        }

        const target = await User.findById(id).select("name email role").lean();
        if (!target) {
            return res.status(404).json({ success: false, message: "User not found." });
        }
        if (!MANAGEABLE_USER_ROLES.includes(target.role)) {
            return res.status(403).json({
                success: false,
                message: "Only buyer, seller, and admin accounts can be deleted here."
            });
        }

        if (target.role === "seller") {
            const propertyCount = await Property.countDocuments({ seller: id });
            if (propertyCount > 0) {
                return res.status(409).json({
                    success: false,
                    message: "This seller still has property listings. Delete or reassign them first."
                });
            }
        }

        await Promise.all([
            Favorite.deleteMany({ user: id }),
            AgentChangeRequest.deleteMany({ $or: [{ seller: id }, { buyer: id }] })
        ]);
        await User.findByIdAndDelete(id);

        await logAdminActivity({
            actor: req.user._id,
            action: "user_deleted",
            targetUser: id,
            targetEmail: target.email,
            details: `${target.role} account deleted: ${target.name}`
        });

        return res.json({ success: true, message: "User account deleted." });
    } catch (error) {
        console.error("Super admin user deletion failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to delete the user account."
        });
    }
};
