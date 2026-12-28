const AuthSession = require("../models/AuthSession");
const generateToken = require("./generateToken");
const { SESSION_IDLE_TIMEOUT_MS, getAuthCookieOptions } = require("./sessionConfig");

const issueAuthSession = async (user, res, req) => {
    const now = new Date();
    const session = await AuthSession.create({
        user: user._id,
        lastActivityAt: now,
        expiresAt: new Date(now.getTime() + SESSION_IDLE_TIMEOUT_MS)
    });

    res.cookie(
        "token",
        generateToken(user._id, session._id),
        getAuthCookieOptions(req)
    );
    return session;
};

module.exports = { issueAuthSession };
