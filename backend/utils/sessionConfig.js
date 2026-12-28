const SESSION_IDLE_TIMEOUT_MS = 15 * 60 * 1000;

const getAuthCookieOptions = () => ({
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    maxAge: SESSION_IDLE_TIMEOUT_MS
});

const getClearAuthCookieOptions = () => ({
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax"
});

module.exports = {
    SESSION_IDLE_TIMEOUT_MS,
    getAuthCookieOptions,
    getClearAuthCookieOptions
};
