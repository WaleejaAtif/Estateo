const jwt = require("jsonwebtoken");
const User = require("../models/User");
const AuthSession = require("../models/AuthSession");
const { getClearAuthCookieOptions } = require("../utils/sessionConfig");

const protect = async (req, res, next) => {
    let token;

    if (req.cookies && req.cookies.token) {
        token = req.cookies.token;
    } else if (
        req.headers.authorization &&
        req.headers.authorization.startsWith("Bearer ")
    ) {
        token = req.headers.authorization.split(" ")[1];
    }

    if (!token) {
        return res.status(401).json({
            success: false,
            message: "Not authorized. Please login."
        });
    }

    if (!process.env.JWT_SECRET) {
        const error = new Error("JWT_SECRET is not configured.");
        error.statusCode = 500;
        return next(error);
    }

    let decoded;
    try {
        decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
        res.clearCookie("token", getClearAuthCookieOptions(req));
        return res.status(401).json({
            success: false,
            message: "Your session has expired or is invalid. Please sign in again."
        });
    }

    if (!decoded.id || !decoded.sid) {
        res.clearCookie("token", getClearAuthCookieOptions(req));
        return res.status(401).json({
            success: false,
            message: "Invalid authentication token."
        });
    }

    const [session, user] = await Promise.all([
        AuthSession.findOne({
            _id: decoded.sid,
            user: decoded.id,
            revokedAt: null,
            expiresAt: { $gt: new Date() }
        }).lean(),
        User.findById(decoded.id)
    ]);

    if (!session || !user || user.accountStatus !== "active") {
        res.clearCookie("token", getClearAuthCookieOptions(req));
        return res.status(401).json({
            success: false,
            message: "Your session has expired or your account is unavailable."
        });
    }

    req.user = user;
    req.authSession = session;
    return next();
};

const optionalProtect = (req, res, next) => {
    const hasCookieToken = Boolean(req.cookies && req.cookies.token);
    const hasBearerToken = Boolean(
        req.headers.authorization &&
        req.headers.authorization.startsWith("Bearer ")
    );

    if (!hasCookieToken && !hasBearerToken) {
        return next();
    }

    return protect(req, res, next);
};

const authorize = (...roles) => {
    return (req, res, next) => {
        if (!req.user || !roles.includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: "You do not have permission."
            });
        }

        next();
    };
};

module.exports = { protect, optionalProtect, authorize };
