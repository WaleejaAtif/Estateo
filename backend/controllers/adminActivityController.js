const AdminActivityLog = require("../models/AdminActivityLog");

const ACTION_LABELS = {
    admin_invitation_created: "Invitation Sent",
    admin_invitation_resent: "Invitation Resent",
    admin_invitation_cancelled: "Invitation Cancelled",
    admin_invitation_accepted: "Invitation Accepted",
    admin_activated: "Admin Activated",
    admin_deactivated: "Admin Deactivated",
    user_login: "User Login",
    user_logout: "User Logout",
    login_failed: "Failed Login"
};

const logAdminActivity = async ({
    actor = null,
    action,
    targetUser = null,
    targetEmail = "",
    details = "",
    ipAddress = "",
    userAgent = ""
}) => {
    try {
        await AdminActivityLog.create({
            actor: actor?._id || actor || null,
            action,
            targetUser: targetUser?._id || targetUser || null,
            targetEmail: String(targetEmail || "").toLowerCase().trim(),
            details: String(details || "").slice(0, 300),
            ipAddress: String(ipAddress || "").slice(0, 80),
            userAgent: String(userAgent || "").slice(0, 300)
        });
    } catch (error) {
        console.error("Admin activity log failed:", error.message);
    }
};

const listAdminActivity = async (req, res) => {
    try {
        const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
        const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
        const action = String(req.query.action || "").trim();
        const filter = action ? { action } : {};
        if (req.user?.role !== "super_admin") {
            filter.actor = req.user._id;
        }

        const [logs, total] = await Promise.all([
            AdminActivityLog.find(filter)
                .populate("actor", "name email")
                .populate("targetUser", "name email")
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            AdminActivityLog.countDocuments(filter)
        ]);

        return res.json({
            success: true,
            logs: logs.map((log) => ({
                ...log,
                actionLabel: ACTION_LABELS[log.action] || log.action
            })),
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit)
            }
        });
    } catch (error) {
        console.error("Admin activity listing failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load admin activity."
        });
    }
};

module.exports = { logAdminActivity, listAdminActivity, ACTION_LABELS };
