const mongoose = require("mongoose");

const adminActivityLogSchema = new mongoose.Schema(
    {
        actor: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },
        action: {
            type: String,
            required: true,
            enum: [
                "admin_invitation_created",
                "admin_invitation_resent",
                "admin_invitation_cancelled",
                "admin_invitation_accepted",
                "admin_activated",
                "admin_deactivated",
                "user_login",
                "user_logout",
                "login_failed"
            ]
        },
        targetUser: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },
        targetEmail: {
            type: String,
            default: "",
            trim: true,
            lowercase: true
        },
        details: {
            type: String,
            default: "",
            trim: true,
            maxlength: 300
        },
        ipAddress: {
            type: String,
            default: "",
            trim: true,
            maxlength: 80
        },
        userAgent: {
            type: String,
            default: "",
            trim: true,
            maxlength: 300
        }
    },
    {
        timestamps: { createdAt: true, updatedAt: false }
    }
);

adminActivityLogSchema.index({ createdAt: -1 });

module.exports = mongoose.model("AdminActivityLog", adminActivityLogSchema);
