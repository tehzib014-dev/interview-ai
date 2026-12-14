const multer = require("multer");
const path = require("path");
const abuseLimits = require("../config/abuseLimits");

const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: abuseLimits.uploadMaxBytes,
        files: 1,
        fields: 5,
        fieldSize: 10 * 1024
    },
    fileFilter: (req, file, callback) => {
        const isPdf = path.extname(file.originalname).toLowerCase() === ".pdf" &&
            file.mimetype === "application/pdf";

        if (!isPdf) {
            const error = new Error("Only PDF resumes are supported.");
            error.code = "UNSUPPORTED_RESUME_FILE";
            return callback(error);
        }

        return callback(null, true);
    }
})


module.exports = upload;