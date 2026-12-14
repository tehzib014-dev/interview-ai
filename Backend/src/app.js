const express = require('express');
const cookieParser = require('cookie-parser');
const cors = require("cors")
const csrfProtection = require("./middlewares/csrf.middleware");
const abuseLimits = require("./config/abuseLimits");
const multer = require("multer");
const { getAllowedFrontendOrigins } = require("./config/frontendOrigins");


const app = express();

const trustedProxyHops = Number(process.env.TRUST_PROXY_HOPS);
if (Number.isInteger(trustedProxyHops) && trustedProxyHops >= 0) {
    app.set("trust proxy", trustedProxyHops);
}

const allowedFrontendOrigins = getAllowedFrontendOrigins();

app.use(cors({
    origin(origin, callback) {
        if (!origin || allowedFrontendOrigins.includes(origin)) {
            callback(null, true);
            return;
        }

        callback(null, false);
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"]
}))

app.use(express.json({ limit: abuseLimits.jsonMaxBytes }));
app.use(express.urlencoded({ extended: true, limit: abuseLimits.formMaxBytes }));
app.use(cookieParser());
app.use(csrfProtection);

/* require all the routes here */
const authRouter = require('./routes/auth.routes');
const interviewRouter = require('./routes/interview.routes')

/* using all the routes here */
app.use("/api/auth", authRouter);
app.use("/api/interview", interviewRouter);




app.use((error, req, res, next) => {
    if (res.headersSent) {
        return next(error);
    }

    if (error.status === 413 || error.type === "entity.too.large" || error.code === "LIMIT_FILE_SIZE") {
        return res.status(413).json({ message: "Request payload is too large." });
    }

    if (error.code === "UNSUPPORTED_RESUME_FILE" || error instanceof multer.MulterError) {
        return res.status(400).json({ message: "The uploaded resume is invalid." });
    }

    if (error.status === 400 || error.type === "entity.parse.failed") {
        return res.status(400).json({ message: "Invalid request body." });
    }

    return res.status(500).json({ message: "An unexpected error occurred." });
});

module.exports = app;