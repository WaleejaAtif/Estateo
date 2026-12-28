
const jwt = require("jsonwebtoken");
const { SESSION_IDLE_TIMEOUT_MS } = require("./sessionConfig");

const generateToken = (userId, sessionId) => {
    if (!sessionId) {
        throw new Error("An authenticated session ID is required.");
    }

    return jwt.sign(
        { id: userId, sid: String(sessionId) },
        process.env.JWT_SECRET,
        { expiresIn: SESSION_IDLE_TIMEOUT_MS / 1000 }
    );
};

module.exports = generateToken;
