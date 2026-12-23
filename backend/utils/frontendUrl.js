// Resolves the public frontend origin used in emailed links.
// FRONTEND_URL may contain a comma-separated list for CORS; only the first
// origin is used for links. In production a missing/localhost value is a
// configuration error so emails never point users at localhost.
const getFrontendUrl = () => {
    const raw = process.env.FRONTEND_URL || process.env.CLIENT_URL || "";
    const first = raw.split(",")[0].trim().replace(/\/+$/, "");

    if (first) {
        if (
            process.env.NODE_ENV === "production" &&
            /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(first)
        ) {
            throw new Error(
                "FRONTEND_URL points to localhost in production. Set it to the deployed frontend URL."
            );
        }
        return first;
    }

    if (process.env.NODE_ENV === "production") {
        throw new Error(
            "FRONTEND_URL is not configured. Set it to the deployed frontend URL."
        );
    }

    return "http://localhost:5173";
};

module.exports = getFrontendUrl;
