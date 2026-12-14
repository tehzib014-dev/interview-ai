const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const test = require("node:test");

const mongoTestUri = process.env.SA004_MONGO_TEST_URI;

test("MongoDB atomically reserves first-use quota and protects lease ownership", {
    skip: !mongoTestUri
}, async () => {
    const uri = new URL(mongoTestUri);
    const host = uri.hostname.replace(/^\[|\]$/g, "");
    assert.ok(["localhost", "127.0.0.1", "::1"].includes(host),
        "SA004_MONGO_TEST_URI must target loopback to prevent dropping a non-test database");

    process.env.AI_HOURLY_QUOTA = "3";
    process.env.AI_DAILY_QUOTA = "3";
    process.env.AI_JOB_LOCK_MS = "1800000";

    const mongoose = require("mongoose");
    const usageModel = require("../src/models/usage.model");
    const blacklistTokenModel = require("../src/models/blacklist.model");
    const { reserveUsage, releaseUsage } = require("../src/services/usage.service");
    const databaseName = `sa004_integration_${randomUUID().replace(/-/g, "")}`;
    uri.pathname = `/${databaseName}`;

    let connected = false;
    try {
        await mongoose.connect(uri.toString(), { serverSelectionTimeoutMS: 5000 });
        connected = true;
        await usageModel.createCollection();
        const indexes = await usageModel.collection.indexes();
        assert.ok(indexes.some((index) => index.name === "_id_" && index.key._id === 1));

        const userId = new mongoose.Types.ObjectId();
        const initialReservations = await Promise.all(
            Array.from({ length: 20 }, () => reserveUsage(userId, "ai"))
        );
        const admittedReservations = initialReservations.filter(Boolean);
        assert.equal(admittedReservations.length, 1);

        let usage = await usageModel.findById(userId).lean();
        assert.equal(usage.aiHourlyCount, 1);
        assert.equal(usage.aiDailyCount, 1);

        await usageModel.updateOne(
            { _id: userId },
            { $set: { activeJobExpiresAt: new Date(Date.now() - 1000) } }
        );
        const staleLeaseReservations = await Promise.all(
            Array.from({ length: 20 }, () => reserveUsage(userId, "ai"))
        );
        const admittedStaleLeaseReservations = staleLeaseReservations.filter(Boolean);
        assert.equal(admittedStaleLeaseReservations.length, 1);
        const newerReservation = admittedStaleLeaseReservations[0];

        await releaseUsage(userId, admittedReservations[0]);
        usage = await usageModel.findById(userId).lean();
        assert.equal(usage.activeJobId, newerReservation.jobId);

        await releaseUsage(userId, newerReservation);
        const quotaBoundaryReservations = await Promise.all(
            Array.from({ length: 20 }, () => reserveUsage(userId, "ai"))
        );
        const admittedQuotaBoundaryReservations = quotaBoundaryReservations.filter(Boolean);
        assert.equal(admittedQuotaBoundaryReservations.length, 1);
        usage = await usageModel.findById(userId).lean();
        assert.equal(usage.aiHourlyCount, 3);
        assert.equal(usage.aiDailyCount, 3);
        await releaseUsage(userId, admittedQuotaBoundaryReservations[0]);
        assert.equal(await reserveUsage(userId, "ai"), null);

        const otherUserId = new mongoose.Types.ObjectId();
        assert.ok(await reserveUsage(otherUserId, "ai"));

        const rolloverUserId = new mongoose.Types.ObjectId();
        const now = new Date();
        const previousHour = new Date(Date.UTC(
            now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), now.getUTCHours() - 1
        )).toISOString();
        const previousDay = new Date(Date.UTC(
            now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 1
        )).toISOString();
        await usageModel.create({
            _id: rolloverUserId,
            aiHourlyKey: previousHour,
            aiHourlyCount: 3,
            aiDailyKey: previousDay,
            aiDailyCount: 3
        });
        const afterRollover = await reserveUsage(rolloverUserId, "ai");
        assert.ok(afterRollover);
        usage = await usageModel.findById(rolloverUserId).lean();
        assert.equal(usage.aiHourlyCount, 1);
        assert.equal(usage.aiDailyCount, 1);

        await blacklistTokenModel.createCollection();
        await blacklistTokenModel.createIndexes();
        const blacklistIndexes = await blacklistTokenModel.collection.indexes();
        assert.ok(blacklistIndexes.some((index) =>
            index.key.tokenHash === 1 && index.unique && index.sparse
        ));
        assert.ok(blacklistIndexes.some((index) =>
            index.key.expiresAt === 1 && index.expireAfterSeconds === 0
        ));
        assert.ok(blacklistIndexes.some((index) =>
            index.key.createdAt === 1 && index.expireAfterSeconds === 24 * 60 * 60
        ));

        await blacklistTokenModel.collection.insertMany([
            { token: "legacy-token-one", createdAt: new Date() },
            { token: "legacy-token-two", createdAt: new Date() }
        ]);
        const tokenHash = "a".repeat(64);
        await blacklistTokenModel.create({ tokenHash, expiresAt: new Date(Date.now() + 60_000) });
        await assert.rejects(
            () => blacklistTokenModel.create({ tokenHash, expiresAt: new Date(Date.now() + 60_000) }),
            (error) => error.code === 11000
        );
    } finally {
        if (connected) {
            await mongoose.connection.dropDatabase();
            await mongoose.disconnect();
        }
    }
});
