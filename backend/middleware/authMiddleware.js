
const jwt = require("jsonwebtoken");
const User = require("../models/User");

const protect = async (req, res, next) => {
    try {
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
    throw new Error("JWT_SECRET is not configured.");
}

const decoded = jwt.verify(token, process.env.JWT_SECRET);

if (!decoded.id) {
    return res.status(401).json({
        success: false,
        message: "Invalid authentication token."
    });
}

        const user = await User.findById(decoded.id);

        if (!user || user.accountStatus !== "active") {
            return res.status(401).json({
                success: false,
                message: "Account not found or suspended."
            });
        }

        req.user = user;
        next();

    } catch (error) {
        return res.status(401).json({
            success: false,
            message: "Invalid or expired token."
        });
    }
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
