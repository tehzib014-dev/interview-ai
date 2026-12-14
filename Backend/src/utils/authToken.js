const crypto = require("crypto");
const jwt = require("jsonwebtoken");

const JWT_EXPIRES_IN = "30m";
const AUTH_COOKIE_MAX_AGE = 30 * 60 * 1000;

function createAuthToken(userId) {
    return jwt.sign(
        { id: userId },
        process.env.JWT_SECRET,
        { expiresIn: JWT_EXPIRES_IN }
    );
}

function hashAuthToken(token) {
    return crypto.createHash("sha256").update(token).digest("hex");
}

function getAuthCookieOptions() {
    return {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: AUTH_COOKIE_MAX_AGE
    };
}

function getAuthCookieClearOptions() {
    const { maxAge, ...options } = getAuthCookieOptions();
    return options;
}

module.exports = {
    AUTH_COOKIE_MAX_AGE,
    JWT_EXPIRES_IN,
    createAuthToken,
    hashAuthToken,
    getAuthCookieOptions,
    getAuthCookieClearOptions
};