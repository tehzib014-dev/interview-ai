const assert = require("node:assert/strict");
const { once } = require("node:events");
const test = require("node:test");

process.env.JWT_SECRET = "cors-origin-test-secret";
process.env.GOOGLE_GENAI_API_KEY = "test-api-key";
process.env.NODE_ENV = "test";
delete process.env.FRONTEND_ORIGIN;
delete process.env.FRONTEND_ORIGINS;

const app = require("../src/app");

async function withServer(run) {
    const server = app.listen(0);
    await once(server, "listening");
    try {
        await run(server);
    } finally {
        server.close();
    }
}

test("CORS allows both Vite development origins and handles preflight", async (t) => {
    const server = app.listen(0);
    await once(server, "listening");
    t.after(() => new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
    }));

    const baseUrl = `http://127.0.0.1:${server.address().port}`;

    for (const origin of ["http://localhost:5173", "http://127.0.0.1:5173"]) {
        const getResponse = await fetch(`${baseUrl}/api/auth/get-me`, {
            headers: { Origin: origin }
        });
        assert.equal(getResponse.status, 401);
        assert.equal(getResponse.headers.get("access-control-allow-origin"), origin);
        assert.equal(getResponse.headers.get("access-control-allow-credentials"), "true");

        const preflight = await fetch(`${baseUrl}/api/auth/login`, {
            method: "OPTIONS",
            headers: {
                Origin: origin,
                "Access-Control-Request-Method": "POST",
                "Access-Control-Request-Headers": "content-type"
            }
        });
        assert.ok(preflight.status === 200 || preflight.status === 204);
        assert.equal(preflight.headers.get("access-control-allow-origin"), origin);
        assert.equal(preflight.headers.get("access-control-allow-credentials"), "true");
        assert.match(preflight.headers.get("access-control-allow-methods") || "", /POST/);
    }

    const missingOrigin = await fetch(`${baseUrl}/api/auth/get-me`);
    assert.equal(missingOrigin.status, 401);

    const externalOrigin = "https://untrusted.example";
    const externalGet = await fetch(`${baseUrl}/api/auth/get-me`, {
        headers: { Origin: externalOrigin }
    });
    assert.equal(externalGet.headers.get("access-control-allow-origin"), null);
    assert.equal(externalGet.headers.get("access-control-allow-credentials"), null);

    const externalPreflight = await fetch(`${baseUrl}/api/auth/login`, {
        method: "OPTIONS",
        headers: {
            Origin: externalOrigin,
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type"
        }
    });
    assert.ok(externalPreflight.status === 200 || externalPreflight.status === 204);
    assert.equal(externalPreflight.headers.get("access-control-allow-origin"), null);

    const missingUnsafeOrigin = await fetch(`${baseUrl}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "test@example.com", password: "ValidPassword123!" })
    });
    assert.equal(missingUnsafeOrigin.status, 403);

    const externalUnsafeOrigin = await fetch(`${baseUrl}/api/auth/login`, {
        method: "POST",
        headers: {
            Origin: externalOrigin,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ email: "test@example.com", password: "ValidPassword123!" })
    });
    assert.equal(externalUnsafeOrigin.status, 403);

    const allowedUnsafeOrigin = await fetch(`${baseUrl}/api/auth/register`, {
        method: "POST",
        headers: {
            Origin: "http://127.0.0.1:5173",
            "Content-Type": "application/json"
        },
        body: JSON.stringify({ username: "A", email: "bad", password: "short" })
    });
    assert.equal(allowedUnsafeOrigin.status, 400);
    assert.equal(allowedUnsafeOrigin.headers.get("access-control-allow-origin"), "http://127.0.0.1:5173");
});

test("configured production origin is exact and environment origin list is supported", async () => {
    process.env.NODE_ENV = "production";
    process.env.FRONTEND_ORIGIN = "https://app.example.com";
    process.env.FRONTEND_ORIGINS = "https://admin.example.com, https://app.example.com";

    delete require.cache[require.resolve("../src/config/frontendOrigins")];
    const { getAllowedFrontendOrigins, isAllowedFrontendOrigin } = require("../src/config/frontendOrigins");

    assert.deepEqual(getAllowedFrontendOrigins(), ["https://app.example.com", "https://admin.example.com"]);
    assert.equal(isAllowedFrontendOrigin("https://app.example.com"), true);
    assert.equal(isAllowedFrontendOrigin("https://admin.example.com"), true);
    assert.equal(isAllowedFrontendOrigin("https://evil.example.com"), false);
    assert.equal(isAllowedFrontendOrigin(null), false);
});
