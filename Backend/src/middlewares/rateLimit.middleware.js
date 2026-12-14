const { rateLimit } = require("express-rate-limit");
const abuseLimits = require("../config/abuseLimits");

function createLimiter(config, keyGenerator) {
    return rateLimit({
        windowMs: config.windowMs,
        limit: config.limit,
        standardHeaders: "draft-8",
        legacyHeaders: false,
        ...(keyGenerator ? { keyGenerator } : {}),
        handler: (req, res) => res.status(429).json({ message: config.message })
    });
}

const loginLimiter = createLimiter(abuseLimits.login);
const registrationLimiter = createLimiter(abuseLimits.registration);
const aiLimiter = createLimiter(abuseLimits.ai, (req) => `user:${req.user.id}`);
const pdfLimiter = createLimiter(abuseLimits.pdf, (req) => `user:${req.user.id}`);

module.exports = { loginLimiter, registrationLimiter, aiLimiter, pdfLimiter };