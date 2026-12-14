const jwt = require("jsonwebtoken");
const tokenBlacklistModel = require("../models/blacklist.model");
const { hashAuthToken } = require("../utils/authToken");

async function authUser(req, res, next) {
    const token = req.cookies.token;

    if (!token) {
        return res.status(401).json({
            message: "Token not provided."
        })
    }

    let decoded;
    try {
        decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err){
        return res.status(401).json({
            message: "Invalid token."
        })
    }

    if (!decoded.id || !decoded.exp) {
        return res.status(401).json({
            message: "Invalid token."
        })
    }

    const tokenHash = hashAuthToken(token);
    const isTokenBlacklisted = await tokenBlacklistModel.findOne({
        $or: [{ tokenHash }, { token }]
    });

    if (isTokenBlacklisted) {
        return res.status(401).json({
            message: "Token is invalid."
        })
    }

    req.user = decoded;
    req.authTokenHash = tokenHash;
    req.authTokenExpiresAt = new Date(decoded.exp * 1000);
    return next();
}

module.exports = {
    authUser
}