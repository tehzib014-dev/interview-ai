const assert = require("node:assert/strict");
const { once } = require("node:events");
const { randomBytes } = require("node:crypto");
const http = require("node:http");
const test = require("node:test");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "abuse-protection-test-secret";
process.env.GOOGLE_GENAI_API_KEY = "test-api-key";
process.env.LOGIN_RATE_LIMIT = "2";
process.env.REGISTRATION_RATE_LIMIT = "2";
process.env.AI_RATE_LIMIT = "4";
process.env.PDF_RATE_LIMIT = "4";
process.env.AI_HOURLY_QUOTA = "2";
process.env.AI_DAILY_QUOTA = "3";
process.env.PDF_HOURLY_QUOTA = "2";
process.env.AI_JOB_LOCK_MS = "600000";

const userModel = require("../src/models/user.model");
const tokenBlacklistModel = require("../src/models/blacklist.model");
const usageModel = require("../src/models/usage.model");
const interviewReportModel = require("../src/models/interviewReport.model");
const aiServices = require("../src/services/ai.services");
const abuseLimits = require("../src/config/abuseLimits");
const pdfParse = require("pdf-parse");

const users = {
    userA: "64b000000000000000000001",
    userB: "64b000000000000000000002",
    userC: "64b000000000000000000003",
    userD: "64b000000000000000000004",
    userE: "64b000000000000000000005",
    userF: "64b000000000000000000006",
    userG: "64b000000000000000000007",
    userH: "64b000000000000000000008",
    userI: "64b000000000000000000009",
    userJ: "64b00000000000000000000a",
    userK: "64b00000000000000000000b",
    userL: "64b00000000000000000000c",
    userM: "64b00000000000000000000d",
    userN: "64b00000000000000000000e",
    userP: "64b00000000000000000000f"
};
const reportA = "64b000000000000000000011";
const reportB = "64b000000000000000000012";
const reportF = "64b000000000000000000016";
const reportG = "64b000000000000000000017";
const reportJ = "64b00000000000000000001a";
const reportL = "64b00000000000000000001c";
const reportM = "64b00000000000000000001d";
const reportP = "64b00000000000000000001f";
const usage = new Map();
let generationGate = null;
let generationStarted = null;
let onUsageReleased = null;
let pdfGate = null;
let pdfStarted = null;
let failNextGeneration = false;
let generationCalls = 0;
let reservationCalls = 0;

const originalUserFindOne = userModel.findOne;
const originalBlacklistFindOne = tokenBlacklistModel.findOne;
const originalReserve = usageModel.findOneAndUpdate;
const originalRelease = usageModel.updateOne;
const originalReportFindOne = interviewReportModel.findOne;
const originalReportCreate = interviewReportModel.create;
const originalGenerateReport = aiServices.generateInterviewReport;
const originalGeneratePdf = aiServices.generateResumePdf;

userModel.findOne = async () => null;
tokenBlacklistModel.findOne = async () => null;
usageModel.findOneAndUpdate = async (filter, update) => {
    reservationCalls += 1;
    const userId = String(filter._id);
    const state = usage.get(userId) ?? {};
    const fields = update[0].$set;
    const matchesBranch = (branch) => Object.entries(branch).every(([field, expected]) => {
        const actual = field === "activeJobExpiresAt" && state[field] !== undefined
            ? new Date(state[field])
            : state[field];

        if (expected && typeof expected === "object" && "$exists" in expected) {
            return expected.$exists ? actual !== undefined : actual === undefined;
        }
        if (expected && typeof expected === "object" && "$lte" in expected) {
            return actual !== undefined && actual <= expected.$lte;
        }
        if (expected && typeof expected === "object" && "$lt" in expected) {
            return actual < expected.$lt;
        }
        if (expected && typeof expected === "object" && "$ne" in expected) {
            return actual !== expected.$ne;
        }
        return actual === expected;
    });
    if (!filter.$and.every((condition) => condition.$or.some(matchesBranch))) {
        return null;
    }

    if (Object.hasOwn(fields, "aiHourlyCount")) {
        state.aiHourlyCount = state.aiHourlyKey === fields.aiHourlyKey ? (state.aiHourlyCount ?? 0) + 1 : 1;
        state.aiHourlyKey = fields.aiHourlyKey;
        state.aiDailyCount = state.aiDailyKey === fields.aiDailyKey ? (state.aiDailyCount ?? 0) + 1 : 1;
        state.aiDailyKey = fields.aiDailyKey;
    }

    if (Object.hasOwn(fields, "pdfHourlyCount")) {
        state.pdfHourlyCount = state.pdfHourlyKey === fields.pdfHourlyKey ? (state.pdfHourlyCount ?? 0) + 1 : 1;
        state.pdfHourlyKey = fields.pdfHourlyKey;
    }

    state.activeJobId = fields.activeJobId;
    state.activeJobExpiresAt = fields.activeJobExpiresAt.getTime();
    usage.set(userId, state);
    return { _id: userId };
};
usageModel.updateOne = async (filter) => {
    const state = usage.get(String(filter._id));
    if (state?.activeJobId === filter.activeJobId) {
        delete state.activeJobId;
        delete state.activeJobExpiresAt;
        onUsageReleased?.(String(filter._id));
    }
    return { modifiedCount: 1 };
};
interviewReportModel.findOne = async ({ _id, user }) => {
    if (String(_id) === reportA && String(user) === users.userA) {
        return { resume: "A resume", jobDescription: "A role", selfDescription: "A" };
    }
    if (String(_id) === reportB && String(user) === users.userB) {
        return { resume: "B resume", jobDescription: "B role", selfDescription: "B" };
    }
    if (String(_id) === reportF && String(user) === users.userF) {
        return { resume: "F resume", jobDescription: "F role", selfDescription: "F" };
    }
    if (String(_id) === reportG && String(user) === users.userG) {
        return { resume: "G resume", jobDescription: "G role", selfDescription: "G" };
    }
    if (String(_id) === reportJ && String(user) === users.userJ) {
        return { resume: "J resume", jobDescription: "J role", selfDescription: "J" };
    }
    if (String(_id) === reportL && String(user) === users.userL) {
        return { resume: "L resume", jobDescription: "L role", selfDescription: "L" };
    }
    if (String(_id) === reportM && String(user) === users.userM) {
        return { resume: "M resume", jobDescription: "M role", selfDescription: "M" };
    }
    if (String(_id) === reportP && String(user) === users.userP) {
        return { resume: "P resume", jobDescription: "P role", selfDescription: "P" };
    }
    return null;
};
interviewReportModel.create = async (data) => ({ ...data, _id: `report-${generationCalls}` });
aiServices.generateInterviewReport = async () => {
    generationCalls += 1;
    generationStarted?.();
    if (generationGate) await generationGate;
    if (failNextGeneration) {
        failNextGeneration = false;
        throw new Error("external provider failure");
    }
    return { title: "Engineer" };
};
aiServices.generateResumePdf = async () => {
    pdfStarted?.();
    if (pdfGate) await pdfGate;
    return Buffer.from("test-pdf");
};

const app = require("../src/app");

test("abuse controls enforce rate limits, atomic user quotas, concurrency, and payload limits", async (t) => {
    const server = app.listen(0);
    await once(server, "listening");
    t.after(async () => {
        await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
        userModel.findOne = originalUserFindOne;
        tokenBlacklistModel.findOne = originalBlacklistFindOne;
        usageModel.findOneAndUpdate = originalReserve;
        usageModel.updateOne = originalRelease;
        interviewReportModel.findOne = originalReportFindOne;
        interviewReportModel.create = originalReportCreate;
        aiServices.generateInterviewReport = originalGenerateReport;
        aiServices.generateResumePdf = originalGeneratePdf;
    });

    const baseUrl = `http://127.0.0.1:${server.address().port}`;
    const origin = "http://localhost:5173";
    const cookieFor = (userId) => `token=${jwt.sign({ id: userId }, process.env.JWT_SECRET, { expiresIn: "30m" })}`;
    const postAuth = (path, body) => fetch(`${baseUrl}/api/auth/${path}`, {
        method: "POST",
        headers: { Origin: origin, "Content-Type": "application/json" },
        body: JSON.stringify(body)
    });
    const makeInterviewForm = (jobDescription = "Software engineer role description", selfDescription = "Experienced engineer") => {
        const form = new FormData();
        form.append("jobDescription", jobDescription);
        form.append("selfDescription", selfDescription);
        return form;
    };
    const generate = (userId, form = makeInterviewForm(), signal) => fetch(`${baseUrl}/api/interview/`, {
        method: "POST",
        headers: { Origin: origin, Cookie: cookieFor(userId) },
        body: form,
        signal
    });
    const pdf = (userId, reportId, signal) => fetch(`${baseUrl}/api/interview/resume/pdf/${reportId}`, {
        method: "POST",
        headers: { Origin: origin, Cookie: cookieFor(userId) },
        signal
    });
    const hasRateLimitHeaders = (response) =>
        Boolean(response.headers.get("ratelimit") || response.headers.get("ratelimit-policy"));
    const requestInvalidInterviewJson = (body) => fetch(`${baseUrl}/api/interview/`, {
        method: "POST",
        headers: {
            Origin: origin,
            Cookie: cookieFor(randomBytes(12).toString("hex")),
            "Content-Type": "application/json"
        },
        body: JSON.stringify(body)
    });

    const loginBody = { email: "unknown@example.com", password: "legacy-password" };
    assert.equal((await postAuth("login", loginBody)).status, 400);
    assert.equal((await postAuth("login", loginBody)).status, 400);
    const limitedLogin = await postAuth("login", loginBody);
    assert.equal(limitedLogin.status, 429);
    assert.match((await limitedLogin.json()).message, /Too many login attempts/);
    assert.equal(hasRateLimitHeaders(limitedLogin), true);

    const weakRegistration = { username: "New User", email: "new@example.com", password: "short" };
    assert.equal((await postAuth("register", weakRegistration)).status, 400);
    assert.equal((await postAuth("register", weakRegistration)).status, 400);
    const limitedRegistration = await postAuth("register", weakRegistration);
    assert.equal(limitedRegistration.status, 429);
    assert.equal(hasRateLimitHeaders(limitedRegistration), true);

    const reservationCallsBeforeInvalid = reservationCalls;
    const generationCallsBeforeInvalid = generationCalls;
    const invalidInterviewBodies = [
        {},
        { jobDescription: "   ", selfDescription: "   " },
        { jobDescription: "short role", selfDescription: "Experienced candidate" },
        { jobDescription: "x".repeat(5001), selfDescription: "Experienced candidate" },
        { jobDescription: "Valid job description for the backend position", selfDescription: "x".repeat(5001) },
        { jobDescription: ["unexpected object type"], selfDescription: "Experienced candidate" },
        { jobDescription: "Valid job description for the backend position", selfDescription: "Experienced candidate", userId: users.userB }
    ];
    for (const body of invalidInterviewBodies) {
        assert.equal((await requestInvalidInterviewJson(body)).status, 400);
    }
    assert.equal((await generate(users.userA, makeInterviewForm("", ""))).status, 400);
    assert.equal(reservationCalls, reservationCallsBeforeInvalid);
    assert.equal(generationCalls, generationCallsBeforeInvalid);
    assert.equal((await generate(users.userA)).status, 201);
    assert.equal((await generate(users.userA)).status, 201);
    const aiQuotaExceeded = await generate(users.userA);
    assert.equal(aiQuotaExceeded.status, 429);
    assert.match((await aiQuotaExceeded.json()).message, /AI usage limit/);
    const aiRateExceeded = await generate(users.userA);
    assert.equal(aiRateExceeded.status, 429);
    assert.equal(hasRateLimitHeaders(aiRateExceeded), true);

    assert.equal((await generate(users.userB)).status, 201);

    let finishGeneration;
    generationGate = new Promise((resolve) => { finishGeneration = resolve; });
    const started = new Promise((resolve) => { generationStarted = resolve; });
    const activeRequest = generate(users.userC);
    await started;
    const concurrentRequest = await generate(users.userC);
    assert.equal(concurrentRequest.status, 429);
    const differentUserRequest = generate(users.userD);
    finishGeneration();
    assert.deepEqual((await Promise.all([activeRequest, differentUserRequest])).map((response) => response.status), [201, 201]);
    generationGate = null;
    generationStarted = null;

    const nowForRace = new Date();
    const raceHourKey = new Date(Date.UTC(
        nowForRace.getUTCFullYear(), nowForRace.getUTCMonth(), nowForRace.getUTCDate(), nowForRace.getUTCHours()
    )).toISOString();
    const raceDayKey = new Date(Date.UTC(
        nowForRace.getUTCFullYear(), nowForRace.getUTCMonth(), nowForRace.getUTCDate()
    )).toISOString();
    usage.set(users.userI, {
        aiHourlyKey: raceHourKey,
        aiHourlyCount: abuseLimits.aiHourlyQuota - 1,
        aiDailyKey: raceDayKey,
        aiDailyCount: abuseLimits.aiDailyQuota - 1
    });
    generationGate = new Promise((resolve) => { finishGeneration = resolve; });
    const raceStarted = new Promise((resolve) => { generationStarted = resolve; });
    const lastSlotRequest = generate(users.userI);
    await raceStarted;
    const competingRequest = await generate(users.userI);
    assert.equal(competingRequest.status, 429);
    finishGeneration();
    assert.equal((await lastSlotRequest).status, 201);
    generationGate = null;
    generationStarted = null;

    usage.set(users.userK, { activeJobExpiresAt: Date.now() - 1 });
    assert.equal((await generate(users.userK)).status, 201);

    failNextGeneration = true;
    assert.equal((await generate(users.userE)).status, 500);
    assert.equal((await generate(users.userE)).status, 201);
    assert.equal((await generate(users.userE)).status, 429);

    let finishDisconnectedGeneration;
    let signalDisconnectedRelease;
    const disconnectedRelease = new Promise((resolve) => { signalDisconnectedRelease = resolve; });
    onUsageReleased = (userId) => {
        if (userId === users.userN) signalDisconnectedRelease();
    };
    generationGate = new Promise((resolve) => { finishDisconnectedGeneration = resolve; });
    const disconnectedStarted = new Promise((resolve) => { generationStarted = resolve; });
    const abortController = new AbortController();
    const disconnectedRequest = generate(users.userN, makeInterviewForm(), abortController.signal);
    await disconnectedStarted;
    abortController.abort();
    await assert.rejects(disconnectedRequest, { name: "AbortError" });
    finishDisconnectedGeneration();
    await disconnectedRelease;
    assert.equal(usage.get(users.userN).aiHourlyCount, 1);
    assert.equal(Object.hasOwn(usage.get(users.userN), "activeJobId"), false);
    onUsageReleased = null;
    generationGate = null;
    generationStarted = null;

    abuseLimits.aiHourlyQuota = 10;
    abuseLimits.aiDailyQuota = 20;
    assert.equal((await pdf(users.userF, reportF)).status, 200);
    assert.equal((await pdf(users.userF, reportF)).status, 200);
    const pdfQuotaExceeded = await pdf(users.userF, reportF);
    assert.equal(pdfQuotaExceeded.status, 429);
    assert.match((await pdfQuotaExceeded.json()).message, /generation usage limit/);

    abuseLimits.aiHourlyQuota = 1;
    abuseLimits.aiDailyQuota = 20;
    assert.equal((await pdf(users.userJ, reportJ)).status, 200);
    const pdfAiQuotaExceeded = await pdf(users.userJ, reportJ);
    assert.equal(pdfAiQuotaExceeded.status, 429);
    assert.match((await pdfAiQuotaExceeded.json()).message, /generation usage limit/);
    assert.equal(usage.get(users.userJ).aiHourlyCount, 1);

    abuseLimits.aiHourlyQuota = 10;
    assert.equal((await pdf(users.userB, reportB)).status, 200);
    const reservationsBeforeDeniedPdf = reservationCalls;
    assert.equal((await pdf(users.userC, reportA)).status, 404);
    assert.equal((await pdf(users.userC, "invalid-id")).status, 400);
    assert.equal(reservationCalls, reservationsBeforeDeniedPdf);

    abuseLimits.pdfHourlyQuota = 10;
    let finishPdf;
    const pdfStartedPromise = new Promise((resolve) => { pdfStarted = resolve; });
    pdfGate = new Promise((resolve) => { finishPdf = resolve; });
    const activePdf = pdf(users.userL, reportL);
    await pdfStartedPromise;
    assert.equal((await pdf(users.userL, reportL)).status, 429);
    const independentPdf = pdf(users.userM, reportM);
    finishPdf();
    assert.deepEqual((await Promise.all([activePdf, independentPdf])).map((response) => response.status), [200, 200]);
    pdfGate = null;
    pdfStarted = null;

    let finishDisconnectedPdf;
    let signalDisconnectedPdfRelease;
    const disconnectedPdfRelease = new Promise((resolve) => { signalDisconnectedPdfRelease = resolve; });
    onUsageReleased = (userId) => {
        if (userId === users.userP) signalDisconnectedPdfRelease();
    };
    pdfGate = new Promise((resolve) => { finishDisconnectedPdf = resolve; });
    const disconnectedPdfStarted = new Promise((resolve) => { pdfStarted = resolve; });
    const pdfAbortController = new AbortController();
    const disconnectedPdfRequest = pdf(users.userP, reportP, pdfAbortController.signal);
    await disconnectedPdfStarted;
    pdfAbortController.abort();
    await assert.rejects(disconnectedPdfRequest, { name: "AbortError" });
    finishDisconnectedPdf();
    await disconnectedPdfRelease;
    assert.equal(usage.get(users.userP).aiHourlyCount, 1);
    assert.equal(usage.get(users.userP).pdfHourlyCount, 1);
    assert.equal(Object.hasOwn(usage.get(users.userP), "activeJobId"), false);
    onUsageReleased = null;
    pdfGate = null;
    pdfStarted = null;

    for (let request = 0; request < 4; request += 1) {
        assert.equal((await pdf(users.userG, reportG)).status, 200);
    }
    const pdfRateExceeded = await pdf(users.userG, reportG);
    assert.equal(pdfRateExceeded.status, 429);
    assert.equal(hasRateLimitHeaders(pdfRateExceeded), true);

    const now = new Date();
    const dayKey = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();
    usage.set(users.userH, { aiDailyKey: dayKey, aiDailyCount: abuseLimits.aiDailyQuota });
    const dailyQuotaExceeded = await generate(users.userH);
    assert.equal(dailyQuotaExceeded.status, 429);
    assert.match((await dailyQuotaExceeded.json()).message, /AI usage limit/);

    const oversizedJson = await fetch(`${baseUrl}/api/auth/login`, {
        method: "POST",
        headers: { Origin: origin, "Content-Type": "application/json" },
        body: JSON.stringify({ email: "x@example.com", password: "x".repeat(110000) })
    });
    assert.equal(oversizedJson.status, 413);

    const oversizedForm = await fetch(`${baseUrl}/api/auth/login`, {
        method: "POST",
        headers: { Origin: origin, "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ email: "x@example.com", password: "x".repeat(110000) })
    });
    assert.equal(oversizedForm.status, 413);

    const normalJson = await postAuth("login", loginBody);
    assert.equal(normalJson.status, 429);
});

test("resume uploads reject wrong file types, invalid signatures, and oversized files", async (t) => {
    const originalBlacklistFindOne = tokenBlacklistModel.findOne;
    const originalReserve = usageModel.findOneAndUpdate;
    const originalRelease = usageModel.updateOne;
    const originalGenerate = aiServices.generateInterviewReport;
    const originalCreateReport = interviewReportModel.create;
    const originalParserDestroy = pdfParse.PDFParse.prototype.destroy;
    const generationCallsBeforeUpload = generationCalls;
    let quotaReservations = 0;
    let parserDestroyCalls = 0;
    let failNextParserDestroy = false;
    tokenBlacklistModel.findOne = async () => null;
    usageModel.findOneAndUpdate = async () => {
        quotaReservations += 1;
        return { reserved: true };
    };
    usageModel.updateOne = async () => ({ modifiedCount: 1 });
    interviewReportModel.create = async (data) => ({ ...data, _id: "64b000000000000000000018" });
    pdfParse.PDFParse.prototype.destroy = async function (...args) {
        parserDestroyCalls += 1;
        const result = await originalParserDestroy.apply(this, args);
        if (failNextParserDestroy) {
            failNextParserDestroy = false;
            throw new Error("internal parser cleanup detail");
        }
        return result;
    };

    const server = app.listen(0);
    await once(server, "listening");
    t.after(async () => {
        await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
        tokenBlacklistModel.findOne = originalBlacklistFindOne;
        usageModel.findOneAndUpdate = originalReserve;
        usageModel.updateOne = originalRelease;
        aiServices.generateInterviewReport = originalGenerate;
        interviewReportModel.create = originalCreateReport;
        pdfParse.PDFParse.prototype.destroy = originalParserDestroy;
    });

    const url = `http://127.0.0.1:${server.address().port}/api/interview/`;
    const makeUpload = () => {
        const form = new FormData();
        form.append("jobDescription", "Software engineer role description");
        return form;
    };
    const sendForm = (form) => fetch(url, {
            method: "POST",
            headers: {
                Origin: "http://localhost:5173",
                Cookie: `token=${jwt.sign({ id: randomBytes(12).toString("hex") }, process.env.JWT_SECRET, { expiresIn: "30m" })}`
            },
            body: form
        });
    const sendFile = (file, filename) => {
        const form = makeUpload();
        form.append("resume", file, filename);
        return sendForm(form);
    };
    const disconnectDuringUpload = () => new Promise((resolve) => {
        const boundary = `sa009-${randomBytes(8).toString("hex")}`;
        const request = http.request(url, {
            method: "POST",
            headers: {
                Origin: "http://localhost:5173",
                Cookie: `token=${jwt.sign({ id: randomBytes(12).toString("hex") }, process.env.JWT_SECRET, { expiresIn: "30m" })}`,
                "Content-Type": `multipart/form-data; boundary=${boundary}`
            }
        });
        request.on("close", resolve);
        request.on("error", resolve);
        request.write(`--${boundary}\r\nContent-Disposition: form-data; name="jobDescription"\r\n\r\nSoftware engineer role description\r\n`);
        request.write(`--${boundary}\r\nContent-Disposition: form-data; name="resume"; filename="resume.pdf"\r\nContent-Type: application/pdf\r\n\r\n%PDF-1.7\n`);
        request.write(Buffer.alloc(1024 * 1024, 65));
        setTimeout(() => request.destroy(), 25);
    });

    const unsupported = await sendFile(new Blob(["not a resume"], { type: "text/plain" }), "resume.txt");
    assert.equal(unsupported.status, 400);

    const forgedMime = await sendFile(new Blob(["not a resume"], { type: "application/pdf" }), "resume.txt");
    assert.equal(forgedMime.status, 400);

    const forgedExtension = await sendFile(new Blob(["not a resume"], { type: "text/plain" }), "resume.pdf");
    assert.equal(forgedExtension.status, 400);

    const invalidPdf = await sendFile(new Blob(["not a PDF"], { type: "application/pdf" }), "resume.pdf");
    assert.equal(invalidPdf.status, 400);
    assert.deepEqual(await invalidPdf.json(), { message: "The uploaded file is not a valid PDF." });

    const destroyCallsBeforeMalformed = parserDestroyCalls;
    failNextParserDestroy = true;
    const malformedPdf = await sendFile(new Blob(["%PDF-1.7\nthis is not a valid PDF structure"], { type: "application/pdf" }), "resume.pdf");
    assert.equal(malformedPdf.status, 400);
    assert.deepEqual(await malformedPdf.json(), { message: "Unable to read the uploaded PDF." });
    assert.equal(parserDestroyCalls, destroyCallsBeforeMalformed + 1);

    const destroyCallsBeforePageLimit = parserDestroyCalls;
    const pagesPdf = await sendFile(new Blob([createMinimalPdf(51)], { type: "application/pdf" }), "resume.pdf");
    assert.equal(pagesPdf.status, 400);
    assert.equal(parserDestroyCalls, destroyCallsBeforePageLimit + 1);

    const destroyCallsBeforeTextLimit = parserDestroyCalls;
    const oversizedTextPdf = await sendFile(new Blob([createMinimalPdf(3, "x".repeat(9000))], { type: "application/pdf" }), "resume.pdf");
    assert.equal(oversizedTextPdf.status, 400);
    assert.equal(parserDestroyCalls, destroyCallsBeforeTextLimit + 1);

    const multipleFiles = makeUpload();
    multipleFiles.append("resume", new Blob([createMinimalPdf()], { type: "application/pdf" }), "one.pdf");
    multipleFiles.append("resume", new Blob([createMinimalPdf()], { type: "application/pdf" }), "two.pdf");
    assert.equal((await sendForm(multipleFiles)).status, 400);

    const tooManyFields = makeUpload();
    tooManyFields.append("resume", new Blob([createMinimalPdf()], { type: "application/pdf" }), "resume.pdf");
    for (let field = 0; field < 6; field += 1) {
        tooManyFields.append(`extra${field}`, "ignored");
    }
    assert.equal((await sendForm(tooManyFields)).status, 400);

    assert.equal(quotaReservations, 0);
    assert.equal(generationCalls, generationCallsBeforeUpload);
    assert.ok(parserDestroyCalls >= 3);

    await disconnectDuringUpload();
    assert.equal(quotaReservations, 0);
    assert.equal(generationCalls, generationCallsBeforeUpload);

    const validPdf = await sendFile(new Blob([createMinimalPdf()], { type: "application/pdf" }), "resume.pdf");
    assert.equal(validPdf.status, 201);
    assert.equal(quotaReservations, 1);
    assert.equal(generationCalls, generationCallsBeforeUpload + 1);

    const oversizedPdf = await sendFile(new Blob([new Uint8Array(3 * 1024 * 1024 + 1)], { type: "application/pdf" }), "resume.pdf");
    assert.equal(oversizedPdf.status, 413);
});

function createMinimalPdf(pageCount = 1, bodyText = "") {
    const header = "%PDF-1.4\n";
    const pageIds = Array.from({ length: pageCount }, (_value, index) => 3 + index * 2);
    const fontId = 3 + pageCount * 2;
    const objects = ["1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n"];
    objects.push(`2 0 obj\n<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageCount} >>\nendobj\n`);

    const escapedText = bodyText.replace(/[\\()]/g, "\\$&");
    const textChunks = escapedText.match(/.{1,120}/g) ?? [];
    const streamContent = textChunks.length
        ? `BT /F1 8 Tf 20 760 Td\n${textChunks.map((chunk) => `(${chunk}) Tj 0 -10 Td`).join("\n")}\nET`
        : "";
    for (let index = 0; index < pageCount; index += 1) {
        const pageId = pageIds[index];
        const contentId = pageId + 1;
        objects.push(`${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`);
        objects.push(`${contentId} 0 obj\n<< /Length ${Buffer.byteLength(streamContent)} >>\nstream\n${streamContent}\nendstream\nendobj\n`);
    }
    objects.push(`${fontId} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n`);

    let document = header;
    const offsets = [0];
    for (const object of objects) {
        offsets.push(Buffer.byteLength(document));
        document += object;
    }
    const xrefOffset = Buffer.byteLength(document);
    document += `xref\n0 ${offsets.length}\n0000000000 65535 f \n`;
    for (const offset of offsets.slice(1)) {
        document += `${String(offset).padStart(10, "0")} 00000 n \n`;
    }
    document += `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
    return Buffer.from(document);
}