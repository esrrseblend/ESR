const { test } = require("node:test");
const assert = require("node:assert/strict");

const {
    createProviderRegistry
} = require("../src/providers/providerRegistry");

test("provider detection never executes the registered adapter", () => {
    const registry = createProviderRegistry();
    let executionCount = 0;

    registry.registerProvider({
        id: "security-test",
        name: "Security Test",
        integrationType: "official-api",
        domains: ["security.example"],
        execute: async () => {
            executionCount++;
            return {};
        }
    });

    const provider = registry.getProviderForUrl(
        "https://security.example/path"
    );

    assert.equal(provider.id, "security-test");
    assert.equal(executionCount, 0);
});

test("provider detection rejects HTTP and credential-bearing URLs", () => {
    const registry = createProviderRegistry();

    registry.registerProvider({
        id: "security-test",
        name: "Security Test",
        integrationType: "official-api",
        domains: ["security.example"],
        execute: async () => ({})
    });

    assert.equal(
        registry.getProviderForUrl("http://security.example"),
        null
    );

    assert.equal(
        registry.getProviderForUrl("https://user:pass@security.example"),
        null
    );
});
