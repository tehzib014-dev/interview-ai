function configuredLimit(name, fallback) {
    const value = Number(process.env[name]);
    return Number.isInteger(value) && value > 0 ? value : fallback;
}

const aiRequestTimeoutMs = Math.min(configuredLimit("AI_REQUEST_TIMEOUT_MS", 15 * 60 * 1000), 20 * 60 * 1000);

const abuseLimits = {
    login: {
        windowMs: 15 * 60 * 1000,
        limit: configuredLimit("LOGIN_RATE_LIMIT", 10),
        message: "Too many login attempts. Try again later."
    },
    registration: {
        windowMs: 60 * 60 * 1000,
        limit: configuredLimit("REGISTRATION_RATE_LIMIT", 5),
        message: "Too many registration attempts. Try again later."
    },
    ai: {
        windowMs: 60 * 60 * 1000,
        limit: configuredLimit("AI_RATE_LIMIT", 10),
        message: "AI request limit reached. Try again later."
    },
    pdf: {
        windowMs: 60 * 60 * 1000,
        limit: configuredLimit("PDF_RATE_LIMIT", 10),
        message: "PDF generation limit reached. Try again later."
    },
    aiHourlyQuota: configuredLimit("AI_HOURLY_QUOTA", 5),
    aiDailyQuota: configuredLimit("AI_DAILY_QUOTA", 20),
    pdfHourlyQuota: configuredLimit("PDF_HOURLY_QUOTA", 10),
    aiRequestTimeoutMs,
    aiJobLockMs: Math.max(
        configuredLimit("AI_JOB_LOCK_MS", 30 * 60 * 1000),
        aiRequestTimeoutMs + 3 * 60 * 1000
    ),
    uploadMaxBytes: 3 * 1024 * 1024,
    jsonMaxBytes: "100kb",
    formMaxBytes: "100kb"
};

module.exports = abuseLimits;