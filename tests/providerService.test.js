const { test } = require("node:test");
const assert = require("node:assert/strict");

const {
    registry,
    detectProvider,
    listProviders
} = require("../src/services/providerService");

test("provider detection returns null for an unregistered URL", () => {
    assert.equal(
        detectProvider("https://example.com"),
        null
    );
});

test("provider detection recognizes an explicitly registered domain", () => {
    registry.registerProvider({
        id: "test-provider",
        name: "Test Provider",
        integrationType: "official-api",
        domains: ["provider.example"],
        description: "Test integration.",
        execute: async () => ({})
    });

    const provider = detectProvider("https://provider.example/path");

    assert.equal(provider.id, "test-provider");
    assert.equal(provider.name, "Test Provider");
});

test("provider listing does not expose execute functions", () => {
    const providers = listProviders();

    assert.equal(providers.length, 1);
    assert.equal(providers[0].id, "test-provider");
    assert.equal(
        Object.hasOwn(providers[0], "execute"),
        false
    );
});
