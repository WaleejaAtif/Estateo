
const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const generateToken = require("../utils/generateToken");
const { sendPasswordResetEmail } = require("../services/emailService");
const getFrontendUrl = require("../utils/frontendUrl");
const { logAdminActivity } = require("./adminActivityController");

const PASSWORD_RESET_TTL_MS = 30 * 60 * 1000;

const getResetEmailFailureMessage = (error) => {
    if (error.message === "Email SMTP configuration is missing.") {
        return "SMTP configuration is incomplete. Set SMTP_HOST, SMTP_PORT, SMTP_USER and SMTP_PASS in backend/.env, then restart the backend.";
    }

    if (error.message === "Invalid SMTP port configuration.") {
        return "SMTP_PORT must be a valid port number, usually 587 for Gmail or 465 for SSL.";
    }

    if (error.code === "EAUTH" || error.responseCode === 535) {
        return "SMTP authentication failed. For Gmail, use a Google App Password instead of your normal account password.";
    }

    if (["ECONNECTION", "ETIMEDOUT", "ESOCKET", "EDNS"].includes(error.code)) {
        return "Could not connect to the SMTP server. Check SMTP_HOST, SMTP_PORT, network access, and try again.";
    }

    if (error.code === "EENVELOPE" || error.responseCode === 553) {
        return "The SMTP server rejected the sender address. Check that EMAIL_FROM is a valid sender for this SMTP account.";
    }

    const errorCode = /^[A-Z0-9_]+$/.test(error.code || "")
        ? ` (${error.code})`
        : "";
    return `The email provider rejected the reset email${errorCode}. Check the backend terminal for details.`;
};

// Cookie configuration
const getCookieOptions = () => ({
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000
});

const getRequestMeta = (req) => ({
    ipAddress:
        req.ip ||
        String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() ||
        "",
    userAgent: String(req.headers["user-agent"] || "")
});

// Register User
const registerUser = async (req, res) => {
    try {
        const {
            name,
            phone,
            whatsapp,
            cnic,
            city,
            password,
            role,
            adminInviteCode
        } = req.body;
        const email = req.body.email.toLowerCase().trim();

        // Validate required fields
        if (!name || !email || !phone || !password) {
            return res.status(400).json({
                success: false,
                message: "Please fill all required fields."
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 8 characters."
            });
        }

        const userRole =
            role === "admin" ? "admin" : role === "seller" ? "seller" : "buyer";

        if (
            userRole === "buyer" &&
            (!city?.trim() || !whatsapp?.trim())
        ) {
            return res.status(400).json({
                success: false,
                message: "City and WhatsApp number are required for buyer registration."
            });
        }

        if (userRole === "admin") {
            const configuredCode = process.env.ADMIN_REGISTRATION_CODE;
            const providedBuffer = Buffer.from(
                typeof adminInviteCode === "string" ? adminInviteCode : "",
                "utf8"
            );
            const configuredBuffer = Buffer.from(configuredCode || "", "utf8");
            const inviteCodeIsValid =
                configuredBuffer.length > 0 &&
                providedBuffer.length === configuredBuffer.length &&
                crypto.timingSafeEqual(providedBuffer, configuredBuffer);

            if (!inviteCodeIsValid) {
                return res.status(403).json({
                    success: false,
                    message: "A valid admin invite code is required."
                });
            }
        }

        // Check existing email
        const existingUser = await User.findOne({ email });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "Email is already registered."
            });
        }

        // Create user
        const user = await User.create({
            name: name.trim(),
            email,
            phone: phone.trim(),
            whatsapp: whatsapp ? whatsapp.trim() : phone.trim(),
            ...(userRole === "buyer" && city ? { city: city.trim() } : {}),
            ...(userRole === "buyer" && cnic?.trim() ? { cnic: cnic.trim() } : {}),
            password,
            role: userRole
        });

        // Generate JWT
        const token = generateToken(user._id);

        // Set secure HTTP-only cookie
        res.cookie("token", token, getCookieOptions());

        return res.status(201).json({
            success: true,
            message: "Registration successful.",
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                phone: user.phone,
                whatsapp: user.whatsapp,
                city: user.city,
                bio: user.bio,
                role: user.role,
                profileImage: user.profileImage
            }
        });

    } catch (error) {
        console.error("Registration Error:", error);

        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "Email is already registered."
            });
        }

        return res.status(500).json({
            success: false,
            message: "Registration failed. Please try again."
        });
    }
};

// Login User
const loginUser = async (req, res) => {
    try {
        const { password } = req.body;
        const email = req.body.email.toLowerCase().trim();

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required."
            });
        }

        // Find user and include password
        const user = await User.findOne({ email }).select("+password");

        const requestMeta = getRequestMeta(req);

        if (!user || !(await user.comparePassword(password))) {
            await logAdminActivity({
                action: "login_failed",
                targetEmail: email,
                details: "Invalid email or password.",
                ...requestMeta
            });
            return res.status(401).json({
                success: false,
                message: "Invalid email or password."
            });
        }

        // Check account status
        if (user.accountStatus !== "active") {
            await logAdminActivity({
                actor: user._id,
                action: "login_failed",
                targetUser: user._id,
                targetEmail: user.email,
                details: "Login blocked: account is suspended.",
                ...requestMeta
            });
            return res.status(403).json({
                success: false,
                message: "Your account is suspended."
            });
        }

        // Record last login
        user.lastLoginAt = new Date();
        await user.save();

        await logAdminActivity({
            actor: user._id,
            action: "user_login",
            targetUser: user._id,
            targetEmail: user.email,
            details: `Role: ${user.role}`,
            ...requestMeta
        });

        // Generate JWT
        const token = generateToken(user._id);

        // Set cookie
        res.cookie("token", token, getCookieOptions());

        return res.status(200).json({
            success: true,
            message: "Login successful.",
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                phone: user.phone,
                whatsapp: user.whatsapp,
                city: user.city,
                bio: user.bio,
                role: user.role,
                profileImage: user.profileImage
            }
        });

    } catch (error) {
        console.error("Login Error:", error);

        return res.status(500).json({
            success: false,
            message: "Login failed. Please try again."
        });
    }
};

// Logout User
const logoutUser = async (req, res) => {
    try {
        const token = req.cookies?.token;
        if (token && process.env.JWT_SECRET) {
            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            if (decoded?.id) {
                const user = await User.findById(decoded.id).select("name email role");
                if (user) {
                    await logAdminActivity({
                        actor: user._id,
                        action: "user_logout",
                        targetUser: user._id,
                        targetEmail: user.email,
                        details: `Role: ${user.role}`,
                        ...getRequestMeta(req)
                    });
                }
            }
        }
    } catch (error) {
        // Ignore logout logging errors; the session cookie is still cleared.
    }

    res.clearCookie("token", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: process.env.NODE_ENV === "production" ? "none" : "lax"
    });

    return res.status(200).json({
        success: true,
        message: "Logged out successfully."
    });
};

// Get Logged-in User
const getMe = async (req, res) => {
    try {
        return res.status(200).json({
            success: true,
            user: {
                id: req.user._id,
                name: req.user.name,
                email: req.user.email,
                phone: req.user.phone,
                whatsapp: req.user.whatsapp,
                city: req.user.city,
                bio: req.user.bio,
                role: req.user.role,
                profileImage: req.user.profileImage
            }
        });
    } catch (error) {
        console.error("Get User Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch user profile."
        });
    }
};

const forgotPassword = async (req, res) => {
    const email = req.body.email.toLowerCase().trim();

    try {
        const user = await User.findOne({ email });

        if (!user) {
            return res.status(200).json({
                success: true,
                message: "If an account exists for that email, reset instructions will be sent."
            });
        }

        const resetToken = crypto.randomBytes(32).toString("hex");
        user.passwordResetTokenHash = crypto
            .createHash("sha256")
            .update(resetToken)
            .digest("hex");
        user.passwordResetExpires = new Date(Date.now() + PASSWORD_RESET_TTL_MS);
        await user.save();

        const frontendUrl = getFrontendUrl();
        const resetUrl = `${frontendUrl}/reset-password/${resetToken}`;

        try {
            await sendPasswordResetEmail(user, resetUrl);
        } catch (emailError) {
            user.passwordResetTokenHash = undefined;
            user.passwordResetExpires = undefined;
            await user.save();

            console.error("Password Reset Email Delivery Error:", emailError.message);
            return res.status(503).json({
                success: false,
                message: getResetEmailFailureMessage(emailError)
            });
        }

        return res.status(200).json({
            success: true,
            message: "If an account exists for that email, reset instructions will be sent."
        });
    } catch (error) {
        console.error("Forgot Password Error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to process the password reset request."
        });
    }
};

const resetPassword = async (req, res) => {
    try {
        const tokenHash = crypto
            .createHash("sha256")
            .update(req.body.token)
            .digest("hex");

        const user = await User.findOne({
            passwordResetTokenHash: tokenHash,
            passwordResetExpires: { $gt: new Date() }
        }).select("+passwordResetTokenHash +passwordResetExpires");

        if (!user) {
            return res.status(400).json({
                success: false,
                message: "This password reset link is invalid or has expired. Request a new one."
            });
        }

        user.password = req.body.password;
        user.passwordResetTokenHash = undefined;
        user.passwordResetExpires = undefined;
        await user.save();

        return res.status(200).json({
            success: true,
            message: "Password reset successfully. You can now sign in."
        });
    } catch (error) {
        console.error("Reset Password Error:", error);
        return res.status(500).json({
            success: false,
            message: "Unable to reset the password."
        });
    }
};

module.exports = {
    registerUser,
    loginUser,
    logoutUser,
    getMe,
    forgotPassword,
    resetPassword
};
