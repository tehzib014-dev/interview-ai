const assert = require("node:assert/strict");
const { once } = require("node:events");
const test = require("node:test");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "auth-cookie-test-secret";
process.env.GOOGLE_GENAI_API_KEY = "test-api-key";
process.env.NODE_ENV = "production";
process.env.FRONTEND_ORIGIN = "http://localhost:5173";

const userModel = require("../src/models/user.model");
const tokenBlacklistModel = require("../src/models/blacklist.model");
const bcrypt = require("bcryptjs");
const { hashAuthToken } = require("../src/utils/authToken");
const app = require("../src/app");

const users = [
    { _id: "64b000000000000000000001", username: "User A", email: "a@example.com", password: "hash-a" },
    { _id: "64b000000000000000000002", username: "User B", email: "b@example.com", password: "hash-b" }
];
const revokedTokenHashes = new Set();
const legacyRevokedTokens = new Set();
const revocationRecords = [];
let duplicateRevocationInsert = false;

const originalFindOne = userModel.findOne;
const originalFindById = userModel.findById;
const originalCreateUser = userModel.create;
const originalFindBlacklist = tokenBlacklistModel.findOne;
const originalCreateBlacklist = tokenBlacklistModel.create;
const originalCompare = bcrypt.compare;

userModel.findOne = async (query) => {
    if (query.$or) {
        return null;
    }
    return users.find((user) => user.email === query.email) ?? null;
};
userModel.findById = async (id) => users.find((user) => String(user._id) === String(id)) ?? null;
userModel.create = async (data) => {
    const user = { ...data, _id: "64b000000000000000000003" };
    users.push(user);
    return user;
};
tokenBlacklistModel.findOne = async (query) => {
    const [{ tokenHash }, { token }] = query.$or;
    return revokedTokenHashes.has(tokenHash) || legacyRevokedTokens.has(token) ? { _id: "revoked" } : null;
};
tokenBlacklistModel.create = async (record) => {
    if (duplicateRevocationInsert) {
        const error = new Error("duplicate token hash");
        error.code = 11000;
        throw error;
    }
    revocationRecords.push(record);
    revokedTokenHashes.add(record.tokenHash);
    return record;
};
bcrypt.compare = async (password, hash) => hash === `hash-${password === "password-for-a" ? "a" : "b"}`;

test("auth cookies are hardened and logout revokes only the active token", async (t) => {
    const server = app.listen(0);
    await once(server, "listening");
    t.after(async () => {
        await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
        userModel.findOne = originalFindOne;
        userModel.findById = originalFindById;
        userModel.create = originalCreateUser;
        tokenBlacklistModel.findOne = originalFindBlacklist;
        tokenBlacklistModel.create = originalCreateBlacklist;
        bcrypt.compare = originalCompare;
    });

    const baseUrl = `http://127.0.0.1:${server.address().port}/api/auth`;
    const origin = "http://localhost:5173";
    const postJson = (path, body, requestOrigin = origin) => fetch(`${baseUrl}/${path}`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Origin: requestOrigin
        },
        body: JSON.stringify(body)
    });
    const cookieFrom = (response) => response.headers.get("set-cookie").split(";")[0];
    const cookieToken = (cookie) => cookie.slice("token=".length);
    const assertSecureCookie = (response, isSecure) => {
        const header = response.headers.get("set-cookie");
        assert.match(header, /HttpOnly/i);
        assert.match(header, /SameSite=Lax/i);
        assert.match(header, /Path=\//i);
        assert.match(header, /Max-Age=1800/i);
        assert.equal(/; Secure(?:;|$)/i.test(header), isSecure);
        const token = cookieToken(cookieFrom(response));
        const payload = jwt.decode(token);
        assert.equal(Object.keys(payload).sort().join(","), "exp,iat,id");
        assert.ok(payload.exp - payload.iat <= 30 * 60);
        assert.equal(response.headers.get("set-cookie").includes(token), true);
        return cookieFrom(response);
    };
    const getMe = (cookie) => fetch(`${baseUrl}/get-me`, {
        headers: { Cookie: cookie }
    });

    const registration = await postJson("register", {
        username: "New User",
        email: "new@example.com",
        password: "long secure passphrase"
    });
    assert.equal(registration.status, 201);
    const registrationCookie = assertSecureCookie(registration, true);
    assert.equal("token" in await registration.json(), false);

    const loginA = await postJson("login", {
        email: users[0].email,
        password: "password-for-a"
    });
    assert.equal(loginA.status, 200);
    const cookieA = assertSecureCookie(loginA, true);
    const tokenA = cookieToken(cookieA);
    assert.equal("token" in await loginA.json(), false);

    process.env.NODE_ENV = "development";
    const loginB = await postJson("login", {
        email: users[1].email,
        password: "password-for-b"
    });
    assert.equal(loginB.status, 200);
    const cookieB = assertSecureCookie(loginB, false);
    process.env.NODE_ENV = "production";

    assert.equal((await getMe(cookieA)).status, 200);
    assert.equal((await getMe(cookieB)).status, 200);

    const oldGetLogout = await fetch(`${baseUrl}/logout`, { headers: { Cookie: cookieA } });
    assert.equal(oldGetLogout.status, 404);

    const unauthenticatedLogout = await fetch(`${baseUrl}/logout`, {
        method: "POST",
        headers: { Origin: origin }
    });
    assert.equal(unauthenticatedLogout.status, 401);

    const wrongOriginLogout = await fetch(`${baseUrl}/logout`, {
        method: "POST",
        headers: { Origin: "https://attacker.example", Cookie: cookieA }
    });
    assert.equal(wrongOriginLogout.status, 403);
    assert.equal((await getMe(cookieA)).status, 200);

    const logout = await fetch(`${baseUrl}/logout`, {
        method: "POST",
        headers: { Origin: origin, Cookie: cookieA }
    });
    assert.equal(logout.status, 200);
    assert.deepEqual(await logout.json(), { message: "User logged out successfully" });
    const clearedCookie = logout.headers.get("set-cookie");
    assert.match(clearedCookie, /^token=;/);
    assert.match(clearedCookie, /HttpOnly/i);
    assert.match(clearedCookie, /SameSite=Lax/i);
    assert.match(clearedCookie, /Path=\//i);
    assert.match(clearedCookie, /; Secure(?:;|$)/i);
    assert.doesNotMatch(clearedCookie, /Max-Age=1800/i);

    assert.equal(revocationRecords.length, 1);
    assert.equal(revocationRecords[0].tokenHash, hashAuthToken(tokenA));
    assert.equal(Object.hasOwn(revocationRecords[0], "token"), false);
    assert.ok(Math.abs(revocationRecords[0].expiresAt.getTime() - jwt.decode(tokenA).exp * 1000) < 1000);
    assert.equal((await getMe(cookieA)).status, 401);
    assert.equal((await getMe(cookieB)).status, 200);

    const legacyToken = jwt.sign({ id: users[1]._id }, process.env.JWT_SECRET, { expiresIn: "30m" });
    legacyRevokedTokens.add(legacyToken);
    assert.equal((await getMe(`token=${legacyToken}`)).status, 401);

    const expiredToken = jwt.sign({ id: users[1]._id }, process.env.JWT_SECRET, { expiresIn: "-1s" });
    assert.equal((await getMe(`token=${expiredToken}`)).status, 401);

    const invalidSignatureToken = jwt.sign({ id: users[1]._id }, "different-test-secret", { expiresIn: "30m" });
    assert.equal((await getMe(`token=${invalidSignatureToken}`)).status, 401);

    const ttlIndex = tokenBlacklistModel.schema.indexes().find(([fields, options]) =>
        fields.expiresAt === 1 && options.expireAfterSeconds === 0
    );
    assert.ok(ttlIndex, "blacklist records should expire when the JWT expires");
    const legacyTtlIndex = tokenBlacklistModel.schema.indexes().find(([fields, options]) =>
        fields.createdAt === 1 && options.expireAfterSeconds === 24 * 60 * 60
    );
    assert.ok(legacyTtlIndex, "legacy blacklist records should also be cleaned up");
    const duplicateCookie = `token=${jwt.sign({ id: users[1]._id, jti: "duplicate-insert-case" }, process.env.JWT_SECRET, { expiresIn: "30m" })}`;
    assert.equal((await getMe(duplicateCookie)).status, 200);
    duplicateRevocationInsert = true;
    const duplicateLogout = await fetch(`${baseUrl}/logout`, {
        method: "POST",
        headers: { Origin: origin, Cookie: duplicateCookie }
    });
    duplicateRevocationInsert = false;
    assert.equal(duplicateLogout.status, 200);
    assert.equal(tokenBlacklistModel.schema.path("tokenHash").isRequired, true);
    assert.equal(tokenBlacklistModel.schema.path("expiresAt").isRequired, true);
    const hashIndex = tokenBlacklistModel.schema.indexes().find(([fields]) => fields.tokenHash === 1);
    assert.equal(hashIndex[1].unique, true);
    assert.equal(hashIndex[1].sparse, true);
    assert.equal(registrationCookie.includes("token="), true);
});