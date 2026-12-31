const { test } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const {
    apiLimiter,
    bypassLimiter,
    developerApiLimiter
} = require("../src/middleware/rateLimiter");

async function startTestServer(limiter) {
    const app = express();
    app.use(limiter);
    app.get("/", (req, res) => res.json({ success: true }));

    const server = app.listen(0, "127.0.0.1");
    await new Promise((resolve, reject) => {
        server.once("listening", resolve);
        server.once("error", reject);
    });

    return {
        url: `http://127.0.0.1:${server.address().port}`,
        close: () => new Promise(resolve => server.close(resolve))
    };
}

test("API limiter allows 30 requests and blocks the 31st", async t => {
    const server = await startTestServer(apiLimiter);
    t.after(() => server.close());

    for (let i = 0; i < 30; i++) {
        const response = await fetch(server.url);
        assert.equal(response.status, 200);
    }

    const blocked = await fetch(server.url);
    assert.equal(blocked.status, 429);

    const body = await blocked.json();
    assert.equal(body.success, false);
});

test("processing limiter allows 10 requests and blocks the 11th", async t => {
    const server = await startTestServer(bypassLimiter);
    t.after(() => server.close());

    for (let i = 0; i < 10; i++) {
        const response = await fetch(server.url);
        assert.equal(response.status, 200);
    }

    const blocked = await fetch(server.url);
    assert.equal(blocked.status, 429);

    const body = await blocked.json();
    assert.equal(body.success, false);
});

test("developer API limiter allows 10 requests and blocks the 11th", async t => {
    const server = await startTestServer(developerApiLimiter);
    t.after(() => server.close());

    for (let i = 0; i < 10; i++) {
        const response = await fetch(server.url);
        assert.equal(response.status, 200);
    }

    const blocked = await fetch(server.url);
    assert.equal(blocked.status, 429);

    const body = await blocked.json();
    assert.equal(body.success, false);
    assert.match(body.error, /10 requests per minute/);
});

