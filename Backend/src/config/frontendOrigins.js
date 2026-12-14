function normalizeOrigin(origin) {
    if (typeof origin !== "string") return null;

    const trimmed = origin.trim();
    if (!trimmed) return null;

    try {
        const url = new URL(trimmed);
        if (url.protocol !== "http:" && url.protocol !== "https:") return null;
        return url.origin;
    } catch {
        return null;
    }
}

function getAllowedFrontendOrigins() {
    const configuredOrigins = [
        process.env.FRONTEND_ORIGIN,
        ...(process.env.FRONTEND_ORIGINS || "").split(",")
    ]
        .map(normalizeOrigin)
        .filter(Boolean);

    if (configuredOrigins.length > 0) {
        return [...new Set(configuredOrigins)];
    }

    if (process.env.NODE_ENV === "production") {
        return [];
    }

    return [
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ];
}

function isAllowedFrontendOrigin(origin) {
    if (typeof origin !== "string") return false;
    const normalized = normalizeOrigin(origin);
    return normalized !== null && getAllowedFrontendOrigins().includes(normalized);
}

module.exports = {
    getAllowedFrontendOrigins,
    isAllowedFrontendOrigin
};
