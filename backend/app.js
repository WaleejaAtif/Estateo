
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");

const connectDB = require("./config/db");
const { notFound, errorHandler } = require("./middleware/errorMiddleware");

const authRoutes = require("./routes/authRoutes");
const propertyRoutes = require("./routes/propertyRoutes");
const adminRoutes = require("./routes/adminRoutes");
const agentRoutes = require("./routes/agentRoutes");
const inquiryRoutes = require("./routes/inquiryRoutes");
const favoriteRoutes = require("./routes/favoriteRoutes");
const reviewRoutes = require("./routes/reviewRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const userRoutes = require("./routes/userRoutes");
const contactRoutes = require("./routes/contactRoutes");
const buyerRoutes = require("./routes/buyerRoutes");
const messageRoutes = require("./routes/messageRoutes");
const visitRoutes = require("./routes/visitRoutes");
const dealRoutes = require("./routes/dealRoutes");
const adminInvitationRoutes = require("./routes/adminInvitationRoutes");
const paymentRoutes = require("./routes/paymentRoutes");
const paymentManagementRoutes = require("./routes/paymentManagementRoutes");
const contentRoutes = require("./routes/contentRoutes");

const app = express();

// CORS configuration - MUST run before database connection
const configuredOrigins = (process.env.FRONTEND_URL || "")
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean);

const allowedOrigins = new Set([
    "https://estateo-fronend.vercel.app",
    "http://localhost:5173",
    ...configuredOrigins
]);
const vercelPreviewOrigin =
    /^https:\/\/estateo-fronend-[a-z0-9-]+\.vercel\.app$/i;
const localhostOrigin = /^http:\/\/localhost:\d+$/;

const baseCorsOptions = {
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    optionsSuccessStatus: 204
};

const isSameOrigin = (origin, req) => {
    const host = req.headers.host;
    if (!origin || !host) return false;

    try {
        return new URL(origin).host === host;
    } catch {
        return false;
    }
};

const isOriginAllowed = (origin, req) => {
    if (!origin) return true;
    if (isSameOrigin(origin, req)) return true;

    return (
        allowedOrigins.has(origin) ||
        vercelPreviewOrigin.test(origin) ||
        localhostOrigin.test(origin)
    );
};

app.use((req, res, next) => {
    cors({
        ...baseCorsOptions,
        origin: (origin, callback) => {
            if (isOriginAllowed(origin, req)) {
                return callback(null, origin || true);
            }

            return callback(new Error("Origin not allowed by CORS"));
        }
    })(req, res, next);
});

// Handle JSON and cookies
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Request logging
app.use((req, res, next) => {
    console.log(`[REQ] ${req.method} ${req.originalUrl}`);
    next();
});

// Connect MongoDB before handling API requests
app.use(async (req, res, next) => {
    try {
        await connectDB();
        next();
    } catch (error) {
        next(error);
    }
});

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/properties", propertyRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/agents", agentRoutes);
app.use("/api/inquiries", inquiryRoutes);
app.use("/api/favorites", favoriteRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/users", userRoutes);
app.use("/api/contact", contactRoutes);
app.use("/api/buyers", buyerRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/visits", visitRoutes);
app.use("/api/deals", dealRoutes);
app.use("/api/admin-invitations", adminInvitationRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/payment-management", paymentManagementRoutes);
app.use("/api/content", contentRoutes);

// Root route
app.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Welcome to Estateo Backend API!"
    });
});

// Error handling
app.use(notFound);
app.use(errorHandler);

module.exports = app;
