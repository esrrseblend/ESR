const { test } = require("node:test");
const assert = require("node:assert/strict");
const { validateEnvironment } = require("../src/config/environment");

test("uses development defaults when no environment is supplied", () => {
    assert.deepEqual(validateEnvironment({}), {
        nodeEnv: "development",
        port: 3000
    });
});

test("accepts a valid configured port", () => {
    assert.equal(
        validateEnvironment({ NODE_ENV: "test", PORT: "8080" }).port,
        8080
    );
});

test("rejects an invalid port", () => {
    assert.throws(
        () => validateEnvironment({ NODE_ENV: "test", PORT: "70000" }),
        /PORT must be a valid port/
    );
});

test("rejects production without Turnstile settings", () => {
    assert.throws(
        () => validateEnvironment({ NODE_ENV: "production" }),
        /Missing required production setting/
    );
});

test("accepts complete production settings", () => {
    assert.deepEqual(
        validateEnvironment({
            NODE_ENV: "production",
            PORT: "3000",
            TURNSTILE_SITE_KEY: "test-site-key",
            TURNSTILE_SECRET_KEY: "test-secret-key",
            TURNSTILE_EXPECTED_HOSTNAME: "esr.lol"
        }),
        {
            nodeEnv: "production",
            port: 3000
        }
    );
});

test("rejects an invalid production hostname", () => {
    assert.throws(
        () => validateEnvironment({
            NODE_ENV: "production",
            TURNSTILE_SITE_KEY: "test-site-key",
            TURNSTILE_SECRET_KEY: "test-secret-key",
            TURNSTILE_EXPECTED_HOSTNAME: "not a hostname"
        }),
        /must be a valid domain name/
    );
});
