const mongoose = require("mongoose");

const adminInvitationSchema = new mongoose.Schema(
    {
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
            match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/
        },
        tokenHash: {
            type: String,
            required: true,
            select: false
        },
        expiresAt: {
            type: Date,
            required: true
        },
        invitedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },
        usedAt: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

adminInvitationSchema.index({ expiresAt: 1 });

module.exports = mongoose.model("AdminInvitation", adminInvitationSchema);
