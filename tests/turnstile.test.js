const { test, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { verifyTurnstile } = require("../src/middleware/turnstile");

const originalFetch = global.fetch;
const originalEnv = {
    secret: process.env.TURNSTILE_SECRET_KEY,
    hostname: process.env.TURNSTILE_EXPECTED_HOSTNAME
};

afterEach(() => {
    global.fetch = originalFetch;

    if (originalEnv.secret === undefined) {
        delete process.env.TURNSTILE_SECRET_KEY;
    } else {
        process.env.TURNSTILE_SECRET_KEY = originalEnv.secret;
    }

    if (originalEnv.hostname === undefined) {
        delete process.env.TURNSTILE_EXPECTED_HOSTNAME;
    } else {
        process.env.TURNSTILE_EXPECTED_HOSTNAME = originalEnv.hostname;
    }
});

function configureEnvironment() {
    process.env.TURNSTILE_SECRET_KEY = "test-secret";
    process.env.TURNSTILE_EXPECTED_HOSTNAME = "esr.lol";
}

test("rejects missing token", async () => {
    configureEnvironment();
    assert.equal(await verifyTurnstile(""), false);
});

test("rejects missing secret configuration", async () => {
    delete process.env.TURNSTILE_SECRET_KEY;
    process.env.TURNSTILE_EXPECTED_HOSTNAME = "esr.lol";

    assert.equal(await verifyTurnstile("test-token"), false);
});

test("rejects missing expected hostname", async () => {
    process.env.TURNSTILE_SECRET_KEY = "test-secret";
    delete process.env.TURNSTILE_EXPECTED_HOSTNAME;

    assert.equal(await verifyTurnstile("test-token"), false);
});

test("accepts a valid Cloudflare response", async () => {
    configureEnvironment();

    global.fetch = async () => ({
        ok: true,
        json: async () => ({
            success: true,
            hostname: "esr.lol",
            action: "esr_bypass"
        })
    });

    assert.equal(await verifyTurnstile("test-token"), true);
});

test("rejects an incorrect hostname", async () => {
    configureEnvironment();

    global.fetch = async () => ({
        ok: true,
        json: async () => ({
            success: true,
            hostname: "wrong.example",
            action: "esr_bypass"
        })
    });

    assert.equal(await verifyTurnstile("test-token"), false);
});

test("rejects an incorrect action", async () => {
    configureEnvironment();

    global.fetch = async () => ({
        ok: true,
        json: async () => ({
            success: true,
            hostname: "esr.lol",
            action: "other_action"
        })
    });

    assert.equal(await verifyTurnstile("test-token"), false);
});

test("rejects unsuccessful Cloudflare responses", async () => {
    configureEnvironment();

    global.fetch = async () => ({
        ok: true,
        json: async () => ({
            success: false,
            hostname: "esr.lol",
            action: "esr_bypass"
        })
    });

    assert.equal(await verifyTurnstile("test-token"), false);
});

test("rejects Cloudflare HTTP errors", async () => {
    configureEnvironment();

    global.fetch = async () => ({ ok: false });

    assert.equal(await verifyTurnstile("test-token"), false);
});

test("rejects network errors", async () => {
    configureEnvironment();

    global.fetch = async () => {
        throw new Error("Network unavailable");
    };

    assert.equal(await verifyTurnstile("test-token"), false);
});

test("rejects non-string tokens", async () => {
    configureEnvironment();

    assert.equal(await verifyTurnstile(null), false);
    assert.equal(await verifyTurnstile({ token: "test" }), false);
});

test("rejects tokens exceeding the length limit", async () => {
    configureEnvironment();

    assert.equal(await verifyTurnstile("a".repeat(2049)), false);
});
