const crypto = require("crypto");
const mongoose = require("mongoose");
const User = require("../models/User");
const AdminInvitation = require("../models/AdminInvitation");
const generateToken = require("../utils/generateToken");
const { sendAdminInvitationEmail } = require("../services/emailService");
const { logAdminActivity } = require("./adminActivityController");
const getFrontendUrl = require("../utils/frontendUrl");

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const generateInviteToken = () => crypto.randomBytes(32).toString("hex");
const hashInviteToken = (token) =>
    crypto.createHash("sha256").update(token).digest("hex");

const buildActivationUrl = (token) => {
    return `${getFrontendUrl()}/activate-admin?token=${token}`;
};

const getCookieOptions = () => ({
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000
});

const serializeInvitation = (invitation) => ({
    _id: invitation._id,
    email: invitation.email,
    expiresAt: invitation.expiresAt,
    usedAt: invitation.usedAt,
    invitedBy: invitation.invitedBy,
    createdAt: invitation.createdAt
});

// POST /api/admin-invitations — admin only
const createInvitation = async (req, res) => {
    try {
        const email = String(req.body?.email || "").toLowerCase().trim();

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            return res.status(400).json({
                success: false,
                message: "A valid email address is required."
            });
        }

        const existingUser = await User.findOne({ email }).select("_id").lean();
        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "An account with this email already exists."
            });
        }

        const now = new Date();
        const pending = await AdminInvitation.findOne({
            email,
            usedAt: null,
            expiresAt: { $gt: now }
        }).lean();
        if (pending) {
            return res.status(409).json({
                success: false,
                message: "An active invitation already exists for this email."
            });
        }

        const token = generateInviteToken();
        const invitation = await AdminInvitation.findOneAndUpdate(
            { email },
            {
                tokenHash: hashInviteToken(token),
                expiresAt: new Date(Date.now() + INVITE_TTL_MS),
                invitedBy: req.user._id,
                usedAt: null
            },
            { returnDocument: "after", upsert: true, setDefaultsOnInsert: true }
        );

        let emailSent = false;
        try {
            await sendAdminInvitationEmail(email, buildActivationUrl(token));
            emailSent = true;
        } catch (emailError) {
            console.error("Admin invitation email failed:", emailError.message);
        }

        await logAdminActivity({
            actor: req.user._id,
            action: "admin_invitation_created",
            targetEmail: email,
            details: emailSent ? "Invitation email sent." : "Invitation created; email delivery failed."
        });

        return res.status(201).json({
            success: true,
            message: emailSent
                ? "Admin invitation sent."
                : "Invitation created, but the email could not be sent. Check SMTP configuration.",
            invitation: serializeInvitation(invitation),
            emailSent
        });
    } catch (error) {
        console.error("Admin invitation creation failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to create the admin invitation."
        });
    }
};

// GET /api/admin-invitations — admin only
const listInvitations = async (req, res) => {
    try {
        const invitations = await AdminInvitation.find()
            .select("-tokenHash")
            .populate("invitedBy", "name email")
            .sort({ createdAt: -1 })
            .limit(200)
            .lean();

        return res.json({
            success: true,
            invitations
        });
    } catch (error) {
        console.error("Admin invitation listing failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to load admin invitations."
        });
    }
};

// POST /api/admin-invitations/:id/resend — admin only
const resendInvitation = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid invitation ID."
            });
        }

        const invitation = await AdminInvitation.findById(id);
        if (!invitation) {
            return res.status(404).json({
                success: false,
                message: "Invitation not found."
            });
        }
        if (invitation.usedAt) {
            return res.status(409).json({
                success: false,
                message: "This invitation has already been accepted."
            });
        }

        const existingUser = await User.findOne({ email: invitation.email })
            .select("_id")
            .lean();
        if (existingUser) {
            invitation.usedAt = new Date();
            await invitation.save();
            return res.status(409).json({
                success: false,
                message: "An account with this email already exists."
            });
        }

        const token = generateInviteToken();
        invitation.tokenHash = hashInviteToken(token);
        invitation.expiresAt = new Date(Date.now() + INVITE_TTL_MS);
        invitation.invitedBy = req.user._id;
        await invitation.save();

        let emailSent = false;
        try {
            await sendAdminInvitationEmail(invitation.email, buildActivationUrl(token));
            emailSent = true;
        } catch (emailError) {
            console.error("Admin invitation resend email failed:", emailError.message);
        }

        await logAdminActivity({
            actor: req.user._id,
            action: "admin_invitation_resent",
            targetEmail: invitation.email,
            details: emailSent ? "Invitation email resent." : "Invitation updated; email delivery failed."
        });

        return res.json({
            success: true,
            message: emailSent
                ? "Invitation resent."
                : "Invitation updated, but the email could not be sent. Check SMTP configuration.",
            invitation: serializeInvitation(invitation),
            emailSent
        });
    } catch (error) {
        console.error("Admin invitation resend failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to resend the invitation."
        });
    }
};

// DELETE /api/admin-invitations/:id — admin only
const cancelInvitation = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid invitation ID."
            });
        }

        const invitation = await AdminInvitation.findById(id);
        if (!invitation) {
            return res.status(404).json({
                success: false,
                message: "Invitation not found."
            });
        }
        if (invitation.usedAt) {
            return res.status(409).json({
                success: false,
                message: "This invitation has already been accepted and cannot be cancelled."
            });
        }

        await AdminInvitation.deleteOne({ _id: invitation._id });

        await logAdminActivity({
            actor: req.user._id,
            action: "admin_invitation_cancelled",
            targetEmail: invitation.email,
            details: "Pending invitation cancelled."
        });

        return res.json({
            success: true,
            message: "Invitation cancelled."
        });
    } catch (error) {
        console.error("Admin invitation cancel failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to cancel the invitation."
        });
    }
};

// POST /api/admin-invitations/verify — public
const verifyInvitation = async (req, res) => {
    try {
        const token = String(req.body?.token || "").trim();

        if (!token || token.length > 128) {
            return res.status(400).json({
                success: false,
                message: "A valid activation token is required."
            });
        }

        const invitation = await AdminInvitation.findOne({
            tokenHash: hashInviteToken(token),
            expiresAt: { $gt: new Date() },
            usedAt: null
        }).select("email expiresAt").lean();

        if (!invitation) {
            return res.status(400).json({
                success: false,
                valid: false,
                message: "This invitation link is invalid or has expired."
            });
        }

        const existingUser = await User.findOne({ email: invitation.email })
            .select("_id")
            .lean();
        if (existingUser) {
            return res.status(409).json({
                success: false,
                valid: false,
                message: "An account with this email already exists."
            });
        }

        return res.json({
            success: true,
            valid: true,
            email: invitation.email,
            expiresAt: invitation.expiresAt
        });
    } catch (error) {
        console.error("Admin invitation verification failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to verify the invitation."
        });
    }
};

// POST /api/admin-invitations/activate — public
const activateInvitation = async (req, res) => {
    try {
        const token = String(req.body?.token || "").trim();
        const name = String(req.body?.name || "").trim();
        const phone = String(req.body?.phone || "").trim();
        const password = String(req.body?.password || "");

        if (!token || token.length > 128) {
            return res.status(400).json({
                success: false,
                message: "A valid activation token is required."
            });
        }
        if (name.length < 2 || name.length > 50) {
            return res.status(400).json({
                success: false,
                message: "Name must be between 2 and 50 characters."
            });
        }
        if (phone.length < 7 || phone.length > 20) {
            return res.status(400).json({
                success: false,
                message: "A valid phone number is required."
            });
        }
        if (password.length < 8 || password.length > 128) {
            return res.status(400).json({
                success: false,
                message: "Password must be between 8 and 128 characters."
            });
        }
        if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
            return res.status(400).json({
                success: false,
                message: "Password must contain at least one letter and one number."
            });
        }

        const invitation = await AdminInvitation.findOne({
            tokenHash: hashInviteToken(token),
            expiresAt: { $gt: new Date() },
            usedAt: null
        });

        if (!invitation) {
            return res.status(400).json({
                success: false,
                message: "This invitation link is invalid or has expired."
            });
        }

        const existingUser = await User.findOne({ email: invitation.email });
        if (existingUser) {
            invitation.usedAt = new Date();
            await invitation.save();
            return res.status(409).json({
                success: false,
                message: "An account with this email already exists."
            });
        }

        const user = await User.create({
            name,
            email: invitation.email,
            phone,
            password,
            role: "admin",
            isEmailVerified: true,
            lastLoginAt: new Date()
        });

        invitation.usedAt = new Date();
        await invitation.save();

        await logAdminActivity({
            actor: invitation.invitedBy,
            action: "admin_invitation_accepted",
            targetUser: user._id,
            targetEmail: user.email,
            details: `Admin account activated for ${user.name}.`
        });

        const jwt = generateToken(user._id);
        res.cookie("token", jwt, getCookieOptions());

        return res.status(201).json({
            success: true,
            message: "Admin account activated.",
            user: {
                _id: user._id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });
    } catch (error) {
        console.error("Admin invitation activation failed:", error.message);
        return res.status(500).json({
            success: false,
            message: "Unable to activate the admin account."
        });
    }
};

module.exports = {
    createInvitation,
    listInvitations,
    resendInvitation,
    cancelInvitation,
    verifyInvitation,
    activateInvitation
};
