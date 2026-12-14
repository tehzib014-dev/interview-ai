const assert = require("node:assert/strict");
const { once } = require("node:events");
const test = require("node:test");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "pdf-endpoint-test-secret";
process.env.GOOGLE_GENAI_API_KEY = "test-api-key";

const interviewReportModel = require("../src/models/interviewReport.model");
const tokenBlacklistModel = require("../src/models/blacklist.model");
const usageModel = require("../src/models/usage.model");
const aiServices = require("../src/services/ai.services");

const userA = "64b000000000000000000001";
const userB = "64b000000000000000000002";
const reportAId = "64b000000000000000000011";
const reportBId = "64b000000000000000000012";
const missingReportId = "64b000000000000000000099";
let findOneCalls = 0;
let reportQueryError = null;
const reports = [
    { _id: reportAId, user: userA, resume: "A resume", jobDescription: "A job", selfDescription: "A profile" },
    { _id: reportBId, user: userB, resume: "B resume", jobDescription: "B job", selfDescription: "B profile" }
];

const originalFindOne = interviewReportModel.findOne;
const originalFindById = interviewReportModel.findById;
const originalBlacklistFindOne = tokenBlacklistModel.findOne;
const originalUsageFindOneAndUpdate = usageModel.findOneAndUpdate;
const originalUsageUpdateOne = usageModel.updateOne;
const originalGenerateResumePdf = aiServices.generateResumePdf;

interviewReportModel.findOne = async (filter) => {
    findOneCalls += 1;
    if (reportQueryError) {
        throw reportQueryError;
    }
    return reports.find((report) =>
        String(report._id) === String(filter._id) && String(report.user) === String(filter.user)
    ) ?? null;
};
interviewReportModel.findById = async (id) => reports.find((report) => String(report._id) === String(id)) ?? null;
tokenBlacklistModel.findOne = async () => null;
usageModel.findOneAndUpdate = async () => ({ reserved: true });
usageModel.updateOne = async () => ({ modifiedCount: 1 });
aiServices.generateResumePdf = async () => Buffer.from("test-pdf");

const app = require("../src/app");

test("PDF endpoint enforces report ownership and validates requests", async (t) => {
    const server = app.listen(0);
    await once(server, "listening");
    t.after(async () => {
        await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
        interviewReportModel.findOne = originalFindOne;
        interviewReportModel.findById = originalFindById;
        tokenBlacklistModel.findOne = originalBlacklistFindOne;
        usageModel.findOneAndUpdate = originalUsageFindOneAndUpdate;
        usageModel.updateOne = originalUsageUpdateOne;
        aiServices.generateResumePdf = originalGenerateResumePdf;
    });

    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    const requestPdf = (reportId, userId) => fetch(`${baseUrl}/api/interview/resume/pdf/${reportId}`, {
        method: "POST",
        headers: {
            Origin: "http://localhost:5173",
            ...(userId ? { Cookie: `token=${jwt.sign({ id: userId }, process.env.JWT_SECRET, { expiresIn: "30m" })}` } : {})
        }
    });
    const requestReport = (reportId, userId) => fetch(`${baseUrl}/api/interview/report/${reportId}`, {
        headers: userId ? { Cookie: `token=${jwt.sign({ id: userId }, process.env.JWT_SECRET, { expiresIn: "30m" })}` } : {}
    });

    assert.equal((await requestReport(reportAId, userA)).status, 200);
    assert.equal((await requestReport(reportBId, userB)).status, 200);

    const foreignReportA = await requestReport(reportAId, userB);
    assert.equal(foreignReportA.status, 404);
    const foreignReportBody = await foreignReportA.json();
    assert.deepEqual(foreignReportBody, { message: "Interview report not found." });

    assert.equal((await requestReport(reportBId, userA)).status, 404);
    const missingFetchedReport = await requestReport(missingReportId, userA);
    assert.equal(missingFetchedReport.status, 404);
    assert.deepEqual(await missingFetchedReport.json(), foreignReportBody);

    const reportCallsBeforeInvalidId = findOneCalls;
    assert.equal((await requestReport("abc123", userA)).status, 400);
    assert.equal(findOneCalls, reportCallsBeforeInvalidId);
    assert.equal((await requestReport(reportAId)).status, 401);

    const ownReportA = await requestPdf(reportAId, userA);
    assert.equal(ownReportA.status, 200);
    assert.equal(ownReportA.headers.get("content-type"), "application/pdf");
    assert.equal(Buffer.from(await ownReportA.arrayBuffer()).toString(), "test-pdf");

    const ownReportB = await requestPdf(reportBId, userB);
    assert.equal(ownReportB.status, 200);
    assert.equal(Buffer.from(await ownReportB.arrayBuffer()).toString(), "test-pdf");

    const crossUserReport = await requestPdf(reportAId, userB);
    assert.equal(crossUserReport.status, 404);
    const crossUserBody = await crossUserReport.json();
    assert.deepEqual(crossUserBody, { message: "Interview report not found." });

    const callsBeforeInvalidId = findOneCalls;
    const invalidId = await requestPdf("abc123", userA);
    assert.equal(invalidId.status, 400);
    assert.equal(findOneCalls, callsBeforeInvalidId);

    const unauthenticated = await requestPdf(reportAId);
    assert.equal(unauthenticated.status, 401);

    const missingReport = await requestPdf(missingReportId, userA);
    assert.equal(missingReport.status, 404);
    assert.deepEqual(await missingReport.json(), crossUserBody);

    reportQueryError = new Error("sensitive database failure");
    const databaseFailure = await requestPdf(reportAId, userA);
    assert.equal(databaseFailure.status, 500);
    assert.deepEqual(await databaseFailure.json(), { message: "Unable to generate resume PDF." });
});