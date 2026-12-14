# Backend Security Configuration

## Abuse limits

The defaults in `src/config/abuseLimits.js` are configurable with these environment variables:

- `LOGIN_RATE_LIMIT` (10 per 15 minutes per IP)
- `REGISTRATION_RATE_LIMIT` (5 per hour per IP)
- `AI_RATE_LIMIT` (10 per hour per authenticated user)
- `PDF_RATE_LIMIT` (10 per hour per authenticated user)
- `AI_HOURLY_QUOTA` (5 per UTC hour per user)
- `AI_DAILY_QUOTA` (20 per UTC day per user)
- `PDF_HOURLY_QUOTA` (10 per UTC hour per user)
- `AI_REQUEST_TIMEOUT_MS` (15-minute Gemini request deadline, capped at 20 minutes, with one attempt)
- `AI_JOB_LOCK_MS` (30-minute default stale-lock window; always at least three minutes longer than the configured Gemini timeout to allow bounded PDF rendering and cleanup)

AI-backed PDF generation counts toward both the AI and PDF quotas. Once admitted to Gemini/PDF generation, a reservation is consumed even if the operation fails or the client disconnects because the provider may already have processed the request. Client disconnect does not cancel in-flight generation; the bounded server-side operation retains its lease until its cleanup completes. The per-user active-job lock is released in `finally`; an interrupted process leaves a lock that can be reclaimed after its expiry.

Usage counters are stored in MongoDB and atomically updated per user. Express rate-limit counters use the package's in-memory store, so they are local to each backend process and reset when that process restarts. They are suitable for local development or a single backend instance; deployments with multiple instances should configure a shared `express-rate-limit` store before relying on IP/request-frequency limits across the fleet.

## Proxy and browser origin

- Set `FRONTEND_ORIGIN` to the exact browser frontend origin in each deployment. It is also used by CORS and unsafe-method Origin validation.
- Optional `FRONTEND_ORIGINS` accepts a comma-separated allow-list for additional exact origins. Configured origins are required in production; development defaults to `http://localhost:5173` and `http://127.0.0.1:5173`.
- `TRUST_PROXY_HOPS` is unset by default, so Express does not trust forwarded client IP headers. Set it to the verified number of trusted reverse-proxy hops only when the deployment is behind a known proxy; do not set it to `true`.

The interview endpoint accepts one PDF resume up to 3 MiB and at most five regular multipart fields. The filename extension, declared MIME type, and PDF signature are preliminary checks; the PDF parser must also accept the structure. Interview JSON/form values are strictly validated (job description 20–5,000 characters, self-description up to 5,000 characters), and unknown fields are rejected. JSON and URL-encoded bodies are limited to 100 KiB.

PDF structure is parsed with parser errors treated as fatal, JavaScript evaluation disabled, a 50-page maximum, and a decoded-image pixel ceiling. Parser resources are destroyed after parsing, including parser failures and page-limit rejection. Parsing still runs in the backend process and currently has no hard execution timeout: file, page, image, and text limits do not isolate a malicious PDF from process CPU/memory. Production should apply container/process memory and CPU limits; a worker/subprocess with a hard termination deadline is a future option if hostile uploads become a material threat.

Gemini receives user data as JSON in explicitly untrusted sections and receives no tools. Responses are length-bounded and validated by strict Zod schemas. For resumes the model returns structured text fields only; the backend inserts those fields into an application-owned HTML template after HTML escaping. Puppeteer executes no JavaScript and permits only its initial `about:blank` request; all other schemes are aborted. Generated PDF size and browser protocol/render times are bounded. Prompt wording is defense-in-depth only: it cannot guarantee prompt-injection immunity, so privilege, ownership, quota, and rendering decisions remain server-controlled.

The MongoDB quota integration test is opt-in and accepts only a loopback URI because it drops a generated temporary database after use. Run it with `SA004_MONGO_TEST_URI=mongodb://127.0.0.1:27017 npm test -- --test-name-pattern="MongoDB atomically"` (set the variable using the syntax for your shell).

## Blacklist index migration

New revocations require a SHA-256 token hash and the JWT's actual expiration timestamp. MongoDB TTL deletion is asynchronous. Legacy raw-token records remain checked by the authentication middleware and expire 24 hours after creation. Before deploying the unique sparse `tokenHash` index to a database that has the previous non-unique `tokenHash_1` index, audit/remove any duplicate non-null hashes and replace the old index with the schema's unique sparse index. Do not rely on Mongoose `autoIndex` to convert an existing index in place; perform this as an explicit database migration. Duplicate concurrent logout inserts are treated as already-revoked and still clear the cookie.

## Runtime and Puppeteer

The backend requires Node.js `>=24.24.0` as declared in `package.json`. Node.js 20 reached end of life on March 24, 2026. Puppeteer `26.1.0` requires Node.js `>=22.12.0` and installs the matching Chrome for Testing build through its postinstall script. If browser downloads are intentionally skipped during dependency installation, run `npx puppeteer browsers install chrome` in the backend before starting PDF generation.

Puppeteer 26.1.0 replaces the old browser-download dependency chain with `@puppeteer/browsers` 3.3.2 and `modern-tar`, and uses Chromium BiDi 157.0.8090. The backend still renders only application-generated HTML, disables JavaScript, blocks every request except `about:blank`, validates the PDF signature/size, and closes browser/page resources in `finally`.
