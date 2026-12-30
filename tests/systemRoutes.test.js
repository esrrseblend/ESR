const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const systemRoutes = require("../src/routes/system");

const app = express();
app.use("/api", systemRoutes);

let server;
let baseUrl;
const originalVersion = process.env.APP_VERSION;

before(async () => {
    process.env.APP_VERSION = "1.0.0";

    server = app.listen(0);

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

    if (originalVersion === undefined) {
        delete process.env.APP_VERSION;
    } else {
        process.env.APP_VERSION = originalVersion;
    }
});

test("health endpoint returns the expected response", async () => {
    const response = await fetch(`${baseUrl}/api/health`);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.deepEqual(body, {
        success: true,
        engine: "ESR",
        version: "1.0.0",
        status: "online"
    });
});

test("status endpoint returns available services", async () => {
    const response = await fetch(`${baseUrl}/api/status`);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.deepEqual(body, {
        success: true,
        status: "operational",
        services: {
            api: "online",
            linkDiagnostics: "available"
        }
    });
});
