
const nodemailer = require("nodemailer");

const createTransporter = () => {
    const {
        SMTP_HOST,
        SMTP_PORT,
        SMTP_USER,
        SMTP_PASS
    } = process.env;

    if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS) {
        throw new Error("Email SMTP configuration is missing.");
    }

    const port = Number(SMTP_PORT);

    if (!Number.isInteger(port) || port <= 0 || port > 65535) {
        throw new Error("Invalid SMTP port configuration.");
    }

    return nodemailer.createTransport({
        host: SMTP_HOST,
        port,
        secure: port === 465,
        auth: {
            user: SMTP_USER,
            pass: SMTP_PASS
        }
    });
};

const escapeHTML = (value = "") => {
    return String(value).replace(/[&<>"']/g, (char) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
};

const sendEmail = async ({ to, subject, html, text }) => {
    if (!to || typeof to !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
        throw new Error("A valid recipient email address is required.");
    }

    if (!subject || typeof subject !== "string") {
        throw new Error("Email subject is required.");
    }

    try {
        const transporter = createTransporter();

        const result = await transporter.sendMail({
            from: process.env.EMAIL_FROM || process.env.SMTP_USER,
            to,
            subject,
            html,
            text
        });

        return {
            success: true,
            messageId: result.messageId
        };
    } catch (error) {
        console.error("Email Service Error:", error.message);
        throw error;
    }
};

const sendWelcomeEmail = async (user) => {
    if (!user || !user.email || !user.name) {
        throw new Error("Valid user information is required.");
    }

    const safeName = escapeHTML(user.name);

    return sendEmail({
        to: user.email,
        subject: "Welcome to Estateo!",
        html: `
            <h2>Welcome to Estateo, ${safeName}!</h2>
            <p>Your account has been created successfully.</p>
            <p>Discover properties and start your real estate journey with Estateo.</p>
            <p>Thank you for joining us!</p>
        `,
        text: `Welcome to Estateo, ${user.name}! Your account has been created successfully.`
    });
};

const sendPasswordResetEmail = async (user, resetUrl) => {
    if (!user || !user.email || !user.name) {
        throw new Error("Valid user information is required.");
    }

    if (!resetUrl || typeof resetUrl !== "string") {
        throw new Error("A password reset URL is required.");
    }

    const safeName = escapeHTML(user.name);
    const safeResetUrl = escapeHTML(resetUrl);

    return sendEmail({
        to: user.email,
        subject: "Reset your Estateo password",
        html: `
            <h2>Password reset request</h2>
            <p>Hello ${safeName},</p>
            <p>Use the link below to choose a new password. It expires in 30 minutes and can only be used once.</p>
            <p><a href="${safeResetUrl}">Reset your password</a></p>
            <p>If you did not request this, you can ignore this email.</p>
        `,
        text: `Hello ${user.name}, reset your Estateo password using this link: ${resetUrl}. The link expires in 30 minutes and can only be used once. If you did not request this, ignore this email.`
    });
};

const sendAgentInvitationEmail = async (agent, activationUrl) => {
    if (!agent || !agent.email || !agent.name) {
        throw new Error("Valid agent information is required.");
    }
    if (!activationUrl || typeof activationUrl !== "string") {
        throw new Error("An activation URL is required.");
    }

    const safeName = escapeHTML(agent.name);
    const safeUrl = escapeHTML(activationUrl);

    return sendEmail({
        to: agent.email,
        subject: "Your Estateo Agent Account Invitation",
        html: `
            <h2>Welcome to Estateo, ${safeName}!</h2>
            <p>An agent account has been created for you on the Estateo platform.</p>
            <p>Click the link below to activate your account and set your password. This link expires in 7 days.</p>
            <p><a href="${safeUrl}">Activate your agent account</a></p>
            <p>If you were not expecting this invitation, you can ignore this email.</p>
        `,
        text: `Welcome to Estateo, ${agent.name}! Activate your agent account and set your password using this link: ${activationUrl}. The link expires in 7 days.`
    });
};

const sendAdminInvitationEmail = async (email, activationUrl) => {
    if (!email || typeof email !== "string") {
        throw new Error("A valid recipient email address is required.");
    }
    if (!activationUrl || typeof activationUrl !== "string") {
        throw new Error("An activation URL is required.");
    }

    const safeUrl = escapeHTML(activationUrl);

    return sendEmail({
        to: email,
        subject: "Your Estateo Admin Account Invitation",
        html: `
            <h2>You've been invited to Estateo</h2>
            <p>An administrator has invited you to join the Estateo platform as an admin.</p>
            <p>Click the link below to activate your account and set your password. This link expires in 7 days and can only be used once.</p>
            <p><a href="${safeUrl}">Activate your admin account</a></p>
            <p>If you were not expecting this invitation, you can ignore this email.</p>
        `,
        text: `You've been invited to join Estateo as an admin. Activate your account and set your password using this link: ${activationUrl}. The link expires in 7 days and can only be used once. If you were not expecting this invitation, ignore this email.`
    });
};

module.exports = {
    sendEmail,
    sendWelcomeEmail,
    sendPasswordResetEmail,
    sendAgentInvitationEmail,
    sendAdminInvitationEmail
};
