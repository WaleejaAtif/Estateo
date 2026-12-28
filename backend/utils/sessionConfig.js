const SESSION_IDLE_TIMEOUT_MS = 15 * 60 * 1000;

const getFirstFrontendUrl = () => {
    const raw = process.env.FRONTEND_URL || process.env.CLIENT_URL || "";
    return raw.split(",")[0].trim().replace(/\/+$/, "");
};

const isLocalUrl = (value) =>
    /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(value);

const isHttpsUrl = (value) => /^https:\/\//i.test(value);

const isSecureRequest = (req) => {
    if (!req) return false;

    const forwardedProto = String(req.headers?.["x-forwarded-proto"] || "")
        .split(",")[0]
        .trim()
        .toLowerCase();

    return Boolean(
        req.secure ||
        forwardedProto === "https" ||
        req.protocol === "https"
    );
};

const hasCrossSiteOrigin = (req) => {
    const origin = req?.headers?.origin;
    const host = req?.headers?.host || req?.hostname || "";

    if (!origin || !host) return false;

    try {
        const originUrl = new URL(origin);
        const requestUrl = new URL(
            `${isSecureRequest(req) ? "https" : "http"}://${host}`
        );

        if (originUrl.protocol !== requestUrl.protocol) return true;

        const originHost = originUrl.hostname.toLowerCase();
        const requestHost = requestUrl.hostname.toLowerCase();

        if (originHost === requestHost) return false;

        return !(
            originHost.endsWith(`.${requestHost}`) ||
            requestHost.endsWith(`.${originHost}`)
        );
    } catch {
        return false;
    }
};

const getRequestHost = (req) => req?.headers?.host || req?.hostname || "";

const isSameHostAsFrontend = (req) => {
    const frontendUrl = getFirstFrontendUrl();
    const host = getRequestHost(req);

    if (!frontendUrl || !host) return false;

    try {
        return new URL(frontendUrl).host === host;
    } catch {
        return false;
    }
};

const useSecureCookies = (req) => {
    if (isSecureRequest(req)) return true;
    if (process.env.NODE_ENV === "production") return true;

    const vercelEnv = process.env.VERCEL_ENV;
    if (vercelEnv === "production" || vercelEnv === "preview") return true;

    const frontendUrl = getFirstFrontendUrl();
    return Boolean(frontendUrl && isHttpsUrl(frontendUrl) && !isLocalUrl(frontendUrl));
};

const useCrossSiteCookies = (req) => {
    if (hasCrossSiteOrigin(req)) return true;
    if (req?.headers?.origin || isSameHostAsFrontend(req)) return false;

    if (process.env.NODE_ENV === "production") return true;

    const vercelEnv = process.env.VERCEL_ENV;
    if (vercelEnv === "production" || vercelEnv === "preview") return true;

    const frontendUrl = getFirstFrontendUrl();
    if (frontendUrl) {
        return isHttpsUrl(frontendUrl) && !isLocalUrl(frontendUrl);
    }

    return false;
};

const getAuthCookieOptions = (req) => {
    const secure = useSecureCookies(req);
    const crossSite = useCrossSiteCookies(req);

    return {
        httpOnly: true,
        secure,
        sameSite: crossSite && secure ? "none" : "lax",
        maxAge: SESSION_IDLE_TIMEOUT_MS
    };
};

const getClearAuthCookieOptions = (req) => {
    const secure = useSecureCookies(req);
    const crossSite = useCrossSiteCookies(req);

    return {
        httpOnly: true,
        secure,
        sameSite: crossSite && secure ? "none" : "lax"
    };
};

module.exports = {
    SESSION_IDLE_TIMEOUT_MS,
    getAuthCookieOptions,
    getClearAuthCookieOptions
};
