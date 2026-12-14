const mongoose = require("mongoose");

const usageSchema = new mongoose.Schema({
    _id: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "users"
    },
    aiHourlyKey: String,
    aiHourlyCount: Number,
    aiDailyKey: String,
    aiDailyCount: Number,
    pdfHourlyKey: String,
    pdfHourlyCount: Number,
    activeJobId: String,
    activeJobExpiresAt: Date
}, {
    versionKey: false
});

const usageModel = mongoose.model("userUsage", usageSchema);

module.exports = usageModel;