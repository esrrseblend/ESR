const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");

const providerRoutes = require("../src/routes/providers");
const { registry } = require("../src/services/providerService");

const app = express();
app.use("/api", providerRoutes);

let server;
let baseUrl;

before(async () => {
    registry.registerProvider({
        id: "route-test-provider",
        name: "Route Test Provider",
        integrationType: "official-api",
        description: "Provider endpoint test.",
        execute: async () => ({ success: true })
    });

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
});

test("providers endpoint returns registered provider metadata", async () => {
    const response = await fetch(`${baseUrl}/api/providers`);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");

    assert.deepEqual(body, {
        success: true,
        providers: [{
            id: "route-test-provider",
            name: "Route Test Provider",
            integrationType: "official-api",
            description: "Provider endpoint test."
        }]
    });
});

test("providers endpoint does not expose execute functions", async () => {
    const response = await fetch(`${baseUrl}/api/providers`);
    const body = await response.json();

    assert.equal(
        Object.hasOwn(body.providers[0], "execute"),
        false
    );
});
