const assert = require("node:assert/strict");
const { afterEach, test } = require("node:test");
const jwt = require("jsonwebtoken");
const AuthSession = require("../models/AuthSession");
const User = require("../models/User");
const adminActivityController = require("../controllers/adminActivityController");
const { SESSION_IDLE_TIMEOUT_MS } = require("../utils/sessionConfig");

const original = {
    jwtSecret: process.env.JWT_SECRET,
    sessionFindOne: AuthSession.findOne,
    sessionFindOneAndUpdate: AuthSession.findOneAndUpdate,
    userFindById: User.findById,
    logAdminActivity: adminActivityController.logAdminActivity
};

adminActivityController.logAdminActivity = async () => {};
const generateToken = require("../utils/generateToken");
const { protect } = require("../middleware/authMiddleware");
const { refreshAuthSession, logoutUser } = require("../controllers/authController");

const makeResponse = () => ({
    statusCode: 200,
    body: null,
    cookies: {},
    clearedCookies: [],
    status(code) {
        this.statusCode = code;
        return this;
    },
    json(body) {
        this.body = body;
        return this;
    },
    cookie(name, value, options) {
        this.cookies[name] = { value, options };
        return this;
    },
    clearCookie(name, options) {
        this.clearedCookies.push({ name, options });
        return this;
    }
});

afterEach(() => {
    process.env.JWT_SECRET = original.jwtSecret;
    AuthSession.findOne = original.sessionFindOne;
    AuthSession.findOneAndUpdate = original.sessionFindOneAndUpdate;
    User.findById = original.userFindById;
    adminActivityController.logAdminActivity = original.logAdminActivity;
});

test("issued JWTs carry a session ID and expire with the idle timeout", () => {
    process.env.JWT_SECRET = "test-session-secret";
    const token = generateToken("user-1", "session-1");
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    assert.equal(decoded.id, "user-1");
    assert.equal(decoded.sid, "session-1");
    assert.equal(decoded.exp - decoded.iat, SESSION_IDLE_TIMEOUT_MS / 1000);
});

test("protected requests reject missing server sessions", async () => {
    process.env.JWT_SECRET = "test-session-secret";
    let capturedFilter;
    AuthSession.findOne = (filter) => {
        capturedFilter = filter;
        return { lean: async () => null };
    };
    User.findById = async () => ({ _id: "user-1", accountStatus: "active" });

    const response = makeResponse();
    let nextCalled = false;
    await protect(
        {
            cookies: { token: generateToken("user-1", "session-1") },
            headers: {}
        },
        response,
        () => { nextCalled = true; }
    );

    assert.equal(response.statusCode, 401);
    assert.equal(nextCalled, false);
    assert.equal(capturedFilter._id, "session-1");
    assert.equal(capturedFilter.user, "user-1");
    assert.equal(capturedFilter.revokedAt, null);
    assert.ok(capturedFilter.expiresAt.$gt instanceof Date);
});

test("protected requests accept an active server session", async () => {
    process.env.JWT_SECRET = "test-session-secret";
    const activeSession = { _id: "session-1", user: "user-1" };
    AuthSession.findOne = () => ({ lean: async () => activeSession });
    const activeUser = { _id: "user-1", accountStatus: "active" };
    User.findById = async () => activeUser;

    const response = makeResponse();
    const request = {
        cookies: { token: generateToken("user-1", "session-1") },
        headers: {}
    };
    let nextCalled = false;
    await protect(request, response, () => { nextCalled = true; });

    assert.equal(nextCalled, true);
    assert.equal(request.user, activeUser);
    assert.equal(request.authSession, activeSession);
});

test("protected requests reject legacy tokens without a session ID", async () => {
    process.env.JWT_SECRET = "test-session-secret";
    AuthSession.findOne = () => {
        throw new Error("A token without sid must not query a session");
    };

    const response = makeResponse();
    let nextCalled = false;
    await protect(
        {
            cookies: {
                token: jwt.sign({ id: "user-1" }, process.env.JWT_SECRET)
            },
            headers: {}
        },
        response,
        () => { nextCalled = true; }
    );

    assert.equal(response.statusCode, 401);
    assert.equal(nextCalled, false);
});

test("session activity refresh renews Mongo expiry and the HTTP-only JWT cookie", async () => {
    process.env.JWT_SECRET = "test-session-secret";
    let capturedFilter;
    let capturedUpdate;
    AuthSession.findOneAndUpdate = async (filter, update) => {
        capturedFilter = filter;
        capturedUpdate = update;
        return { _id: "session-1" };
    };

    const response = makeResponse();
    await refreshAuthSession(
        {
            authSession: { _id: "session-1" },
            user: { _id: "user-1" }
        },
        response
    );

    assert.equal(capturedFilter._id, "session-1");
    assert.equal(capturedFilter.user, "user-1");
    assert.equal(capturedUpdate.$set.expiresAt.getTime() - capturedUpdate.$set.lastActivityAt.getTime(), SESSION_IDLE_TIMEOUT_MS);
    assert.equal(response.cookies.token.options.httpOnly, true);
    const refreshedToken = jwt.verify(response.cookies.token.value, process.env.JWT_SECRET);
    assert.equal(refreshedToken.sid, "session-1");
});

test("logout revokes the Mongo session even when the JWT is expired", async () => {
    process.env.JWT_SECRET = "test-session-secret";
    let capturedFilter;
    let capturedUpdate;
    AuthSession.findOneAndUpdate = async (filter, update) => {
        capturedFilter = filter;
        capturedUpdate = update;
        return {};
    };
    User.findById = () => ({
        select: async () => ({ _id: "user-1", name: "User", email: "user@example.com", role: "buyer" })
    });

    const expiredToken = jwt.sign(
        { id: "user-1", sid: "session-1" },
        process.env.JWT_SECRET,
        { expiresIn: -1 }
    );
    const response = makeResponse();
    await logoutUser({ cookies: { token: expiredToken }, headers: {} }, response);

    assert.equal(response.statusCode, 200);
    assert.equal(capturedFilter._id, "session-1");
    assert.equal(capturedFilter.user, "user-1");
    assert.ok(capturedUpdate.$set.revokedAt instanceof Date);
    assert.ok(capturedUpdate.$set.expiresAt instanceof Date);
    assert.equal(response.clearedCookies[0].name, "token");
});

test("logout reports failure instead of claiming invalidation when Mongo update fails", async () => {
    process.env.JWT_SECRET = "test-session-secret";
    AuthSession.findOneAndUpdate = async () => {
        throw new Error("database unavailable");
    };
    const response = makeResponse();

    await logoutUser(
        { cookies: { token: generateToken("user-1", "session-1") }, headers: {} },
        response
    );

    assert.equal(response.statusCode, 503);
    assert.equal(response.body.success, false);
    assert.equal(response.clearedCookies[0].name, "token");
});
