const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const cors = require("cors");

const developerApiRoutes = require("../src/routes/developerApi");

const app = express();
app.use(express.json({ limit: "10kb" }));
app.use("/api/v1", cors({
    origin: "*",
    methods: ["POST", "OPTIONS"],
    allowedHeaders: ["Content-Type"]
}));
app.use("/api/v1", developerApiRoutes);

let server;
let baseUrl;

before(async () => {
    server = app.listen(0, "127.0.0.1");
    await new Promise((resolve, reject) => {
        server.once("listening", resolve);
        server.once("error", reject);
    });
    baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
    if (server) {
        await new Promise((resolve, reject) => {
            server.close(error => error ? reject(error) : resolve());
        });
    }
});

test("public bypass API validates local network links", async () => {
    const response = await fetch(`${baseUrl}/api/v1/bypass`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: "http://127.0.0.1:3000/" })
    });
    const body = await response.json();

    assert.equal(response.status, 400);
    assert.equal(body.success, false);
    assert.match(body.error, /Private or reserved/);
});

test("public resolve path remains a compatibility alias", async () => {
    const response = await fetch(`${baseUrl}/api/v1/resolve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: "http://127.0.0.1:3000/" })
    });
    const body = await response.json();

    assert.equal(response.status, 400);
    assert.equal(body.success, false);
    assert.match(body.error, /Private or reserved/);
});

test("public resolve API accepts cross-origin preflight requests", async () => {
    const response = await fetch(`${baseUrl}/api/v1/resolve`, {
        method: "OPTIONS",
        headers: {
            Origin: "https://developer.example",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type"
        }
    });

    assert.equal(response.status, 204);
    assert.equal(response.headers.get("access-control-allow-origin"), "*");
    assert.match(response.headers.get("access-control-allow-methods"), /POST/);
});

