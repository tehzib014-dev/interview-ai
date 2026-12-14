const { isAllowedFrontendOrigin } = require("../config/frontendOrigins");

const unsafeMethods = new Set(["POST", "PUT", "PATCH", "DELETE"]);

function csrfProtection(req, res, next) {
    if (!unsafeMethods.has(req.method)) {
        return next();
    }

    if (!isAllowedFrontendOrigin(req.get("origin"))) {
        return res.status(403).json({
            message: "Invalid request origin."
        });
    }

    return next();
}

module.exports = csrfProtection;