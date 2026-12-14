const { randomUUID } = require("crypto");
const usageModel = require("../models/usage.model");
const abuseLimits = require("../config/abuseLimits");

function getUtcWindows(now) {
    const hourStart = new Date(Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate(),
        now.getUTCHours()
    ));
    const dayStart = new Date(Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate()
    ));

    return {
        hourKey: hourStart.toISOString(),
        dayKey: dayStart.toISOString()
    };
}

function buildQuotaFilter(userId, operation, hourKey, dayKey, now) {
    const conditions = [{
        $or: [
            { activeJobExpiresAt: { $exists: false } },
            { activeJobExpiresAt: { $lte: now } }
        ]
    }];

    if (operation === "ai" || operation === "pdf") {
        conditions.push(
            { $or: [
                { aiHourlyKey: hourKey, aiHourlyCount: { $lt: abuseLimits.aiHourlyQuota } },
                { aiHourlyKey: { $ne: hourKey } }
            ] },
            { $or: [
                { aiDailyKey: dayKey, aiDailyCount: { $lt: abuseLimits.aiDailyQuota } },
                { aiDailyKey: { $ne: dayKey } }
            ] }
        );
    }

    if (operation === "pdf") {
        conditions.push({ $or: [
            { pdfHourlyKey: hourKey, pdfHourlyCount: { $lt: abuseLimits.pdfHourlyQuota } },
            { pdfHourlyKey: { $ne: hourKey } }
        ] });
    }

    return { _id: userId, $and: conditions };
}

function buildQuotaUpdate(operation, hourKey, dayKey, jobId, now) {
    const fields = {
        activeJobId: jobId,
        activeJobExpiresAt: new Date(now.getTime() + abuseLimits.aiJobLockMs)
    };

    if (operation === "ai" || operation === "pdf") {
        fields.aiHourlyCount = {
            $cond: [
                { $eq: ["$aiHourlyKey", hourKey] },
                { $add: [{ $ifNull: ["$aiHourlyCount", 0] }, 1] },
                1
            ]
        };
        fields.aiHourlyKey = hourKey;
        fields.aiDailyCount = {
            $cond: [
                { $eq: ["$aiDailyKey", dayKey] },
                { $add: [{ $ifNull: ["$aiDailyCount", 0] }, 1] },
                1
            ]
        };
        fields.aiDailyKey = dayKey;
    }

    if (operation === "pdf") {
        fields.pdfHourlyCount = {
            $cond: [
                { $eq: ["$pdfHourlyKey", hourKey] },
                { $add: [{ $ifNull: ["$pdfHourlyCount", 0] }, 1] },
                1
            ]
        };
        fields.pdfHourlyKey = hourKey;
    }

    return [{ $set: fields }];
}

async function reserveUsage(userId, operation) {
    const now = new Date();
    const { hourKey, dayKey } = getUtcWindows(now);
    const jobId = randomUUID();
    const filter = buildQuotaFilter(userId, operation, hourKey, dayKey, now);
    const update = buildQuotaUpdate(operation, hourKey, dayKey, jobId, now);

    try {
        const reservation = await usageModel.findOneAndUpdate(filter, update, {
            upsert: true,
            returnDocument: "after",
            setDefaultsOnInsert: false,
            updatePipeline: true
        });
        return reservation ? { jobId } : null;
    } catch (error) {
        if (error.code !== 11000) {
            throw error;
        }

        const reservation = await usageModel.findOneAndUpdate(filter, update, {
            upsert: false,
            returnDocument: "after",
            updatePipeline: true
        });
        return reservation ? { jobId } : null;
    }
}

async function releaseUsage(userId, reservation) {
    await usageModel.updateOne(
        { _id: userId, activeJobId: reservation.jobId },
        { $unset: { activeJobId: 1, activeJobExpiresAt: 1 } }
    );
}

module.exports = { reserveUsage, releaseUsage, getUtcWindows };