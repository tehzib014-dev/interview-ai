const assert = require("node:assert/strict");
const { once } = require("node:events");
const test = require("node:test");

process.env.JWT_SECRET = "auth-password-test-secret";
process.env.GOOGLE_GENAI_API_KEY = "test-api-key";

const userModel = require("../src/models/user.model");
const bcrypt = require("bcryptjs");

const existingUser = {
    _id: "64b000000000000000000001",
    username: "Existing User",
    email: "existing@example.com",
    password: "existing-hash"
};

const originalFindOne = userModel.findOne;
const originalCreate = userModel.create;
const originalHash = bcrypt.hash;
const originalCompare = bcrypt.compare;
let findOneCalls = 0;
let createdUser = null;

userModel.findOne = async (query) => {
    findOneCalls += 1;
    if (query.$or) {
        return null;
    }
    return query.email === existingUser.email ? existingUser : null;
};
userModel.create = async (user) => {
    createdUser = user;
    return { ...user, _id: "64b000000000000000000002" };
};
bcrypt.hash = async (password, cost) => `hashed:${password}:${cost}`;
bcrypt.compare = async (password, hash) => password === "old-pass" && hash === existingUser.password;

const app = require("../src/app");

test("auth endpoints enforce registration password policy without blocking legacy login", async (t) => {
    const server = app.listen(0);
    await once(server, "listening");
    t.after(async () => {
        await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
        userModel.findOne = originalFindOne;
        userModel.create = originalCreate;
        bcrypt.hash = originalHash;
        bcrypt.compare = originalCompare;
    });

    const baseUrl = `http://127.0.0.1:${server.address().port}/api/auth`;
    const postJson = (path, body) => fetch(`${baseUrl}/${path}`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Origin: "http://localhost:5173"
        },
        body: JSON.stringify(body)
    });

    const callsBeforeWeakRegistration = findOneCalls;
    const weakRegistration = await postJson("register", {
        username: "New User",
        email: "new@example.com",
        password: "short"
    });
    assert.equal(weakRegistration.status, 400);
    assert.equal(findOneCalls, callsBeforeWeakRegistration);
    assert.equal(createdUser, null);
    assert.equal((await weakRegistration.json()).errors[0].field, "password");

    const commonPassword = await postJson("register", {
        username: "New User",
        email: "new@example.com",
        password: "Password1234"
    });
    assert.equal(commonPassword.status, 400);

    const longRegistration = await postJson("register", {
        username: "New User",
        email: "new@example.com",
        password: "x".repeat(129)
    });
    assert.equal(longRegistration.status, 400);

    const passphrase = "  sturdy river meadow sunrise  ";
    const validRegistration = await postJson("register", {
        username: "  New User  ",
        email: " new@example.com ",
        password: passphrase
    });
    assert.equal(validRegistration.status, 201);
    assert.equal(createdUser.username, "New User");
    assert.equal(createdUser.email, "new@example.com");
    assert.equal(createdUser.password, `hashed:${passphrase}:10`);

    const legacyLogin = await postJson("login", {
        email: existingUser.email,
        password: "old-pass"
    });
    assert.equal(legacyLogin.status, 200);

    const callsBeforeLongLogin = findOneCalls;
    const longLogin = await postJson("login", {
        email: existingUser.email,
        password: "x".repeat(129)
    });
    assert.equal(longLogin.status, 400);
    assert.equal(findOneCalls, callsBeforeLongLogin);
});