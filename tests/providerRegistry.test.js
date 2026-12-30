const { test } = require("node:test");
const assert = require("node:assert/strict");

const {
    createProviderRegistry
} = require("../src/providers/providerRegistry");

test("creates an empty provider registry", () => {
    const registry = createProviderRegistry();

    assert.deepEqual(registry.listProviders(), []);
});

test("registers an official API integration", () => {
    const registry = createProviderRegistry();
    const execute = async () => ({ success: true });

    const provider = registry.registerProvider({
        id: "example-service",
        name: "Example Service",
        integrationType: "official-api",
        description: "Example official API integration.",
        execute
    });

    assert.equal(provider.id, "example-service");
    assert.equal(provider.name, "Example Service");
    assert.equal(provider.execute, execute);
    assert.equal(registry.getProvider("example-service"), provider);
});

test("registers an explicitly authorized integration", () => {
    const registry = createProviderRegistry();

    const provider = registry.registerProvider({
        id: "authorized-service",
        name: "Authorized Service",
        integrationType: "authorized-interface",
        execute: async () => ({ success: true })
    });

    assert.equal(provider.integrationType, "authorized-interface");
});

test("rejects unsupported integration types", () => {
    const registry = createProviderRegistry();

    assert.throws(() => registry.registerProvider({
        id: "unsupported",
        name: "Unsupported",
        integrationType: "unapproved",
        execute: async () => ({})
    }), /approved integration type/);
});

test("rejects duplicate provider IDs", () => {
    const registry = createProviderRegistry();

    const provider = {
        id: "duplicate",
        name: "Duplicate",
        integrationType: "official-api",
        execute: async () => ({})
    };

    registry.registerProvider(provider);

    assert.throws(
        () => registry.registerProvider(provider),
        /already registered/
    );
});

test("rejects providers without an execute function", () => {
    const registry = createProviderRegistry();

    assert.throws(() => registry.registerProvider({
        id: "missing-execute",
        name: "Missing Execute",
        integrationType: "official-api"
    }), /execute function/);
});

test("returns null for an unknown provider", () => {
    const registry = createProviderRegistry();

    assert.equal(registry.getProvider("unknown"), null);
});

test("returns a list of registered providers", () => {
    const registry = createProviderRegistry();

    registry.registerProvider({
        id: "first",
        name: "First",
        integrationType: "official-api",
        execute: async () => ({})
    });

    registry.registerProvider({
        id: "second",
        name: "Second",
        integrationType: "authorized-interface",
        execute: async () => ({})
    });

    assert.deepEqual(
        registry.listProviders().map(provider => provider.id),
        ["first", "second"]
    );
});

test("keeps separate registries independent", () => {
    const first = createProviderRegistry();
    const second = createProviderRegistry();

    first.registerProvider({
        id: "first-only",
        name: "First Only",
        integrationType: "official-api",
        execute: async () => ({})
    });

    assert.equal(first.listProviders().length, 1);
    assert.equal(second.listProviders().length, 0);
});

test("matches an explicitly registered HTTPS hostname", () => {
    const registry = createProviderRegistry();

    const provider = registry.registerProvider({
        id: "example",
        name: "Example",
        integrationType: "official-api",
        domains: ["links.example.com"],
        execute: async () => ({})
    });

    assert.equal(
        registry.getProviderForUrl("https://links.example.com/path"),
        provider
    );
});

test("does not match unregistered subdomains", () => {
    const registry = createProviderRegistry();

    registry.registerProvider({
        id: "example",
        name: "Example",
        integrationType: "official-api",
        domains: ["example.com"],
        execute: async () => ({})
    });

    assert.equal(
        registry.getProviderForUrl("https://links.example.com"),
        null
    );
});

test("does not match HTTP URLs", () => {
    const registry = createProviderRegistry();

    registry.registerProvider({
        id: "example",
        name: "Example",
        integrationType: "official-api",
        domains: ["example.com"],
        execute: async () => ({})
    });

    assert.equal(
        registry.getProviderForUrl("http://example.com"),
        null
    );
});

test("does not match URLs containing credentials", () => {
    const registry = createProviderRegistry();

    registry.registerProvider({
        id: "example",
        name: "Example",
        integrationType: "official-api",
        domains: ["example.com"],
        execute: async () => ({})
    });

    assert.equal(
        registry.getProviderForUrl("https://user:pass@example.com"),
        null
    );
});

test("rejects invalid provider domains", () => {
    const registry = createProviderRegistry();

    assert.throws(() => registry.registerProvider({
        id: "invalid-domain",
        name: "Invalid Domain",
        integrationType: "official-api",
        domains: ["not a hostname"],
        execute: async () => ({})
    }), /valid hostnames/);
});

test("rejects domains already assigned to another provider", () => {
    const registry = createProviderRegistry();

    registry.registerProvider({
        id: "first",
        name: "First",
        integrationType: "official-api",
        domains: ["example.com"],
        execute: async () => ({})
    });

    assert.throws(() => registry.registerProvider({
        id: "second",
        name: "Second",
        integrationType: "official-api",
        domains: ["example.com"],
        execute: async () => ({})
    }), /already registered/);
});

test("returns null for malformed URLs", () => {
    const registry = createProviderRegistry();

    assert.equal(registry.getProviderForUrl("not a URL"), null);
    assert.equal(registry.getProviderForUrl(null), null);
});

test("public provider metadata is frozen", () => {
    const registry = createProviderRegistry();

    registry.registerProvider({
        id: "metadata-test",
        name: "Metadata Test",
        integrationType: "official-api",
        domains: ["metadata-test.example"],
        execute: async () => ({})
    });

    const provider = registry.listProviders()[0];

    assert.equal(Object.isFrozen(provider), true);
    assert.equal(Object.isFrozen(provider.domains), true);
});

test("public provider metadata never exposes adapter functions", () => {
    const registry = createProviderRegistry();

    registry.registerProvider({
        id: "metadata-test",
        name: "Metadata Test",
        integrationType: "official-api",
        domains: ["metadata-test.example"],
        execute: async () => ({})
    });

    const providers = registry.listProviders();

    for (const provider of providers) {
        assert.equal(Object.hasOwn(provider, "execute"), false);
    }
});

test("validates provider hostnames correctly", () => {
    const registry = createProviderRegistry();

    assert.doesNotThrow(() => {
        registry.registerProvider({
            id: "valid-domain",
            name: "Valid Domain",
            integrationType: "official-api",
            domains: ["provider.example", "api.provider.co.uk"],
            execute: async () => ({})
        });
    });

    for (const domain of [
        "bad..example",
        "-bad.example",
        "bad-.example",
        "bad_example.com",
        "not-a-domain"
    ]) {
        assert.throws(() => {
            createProviderRegistry().registerProvider({
                id: "invalid-domain",
                name: "Invalid Domain",
                integrationType: "official-api",
                domains: [domain],
                execute: async () => ({})
            });
        });
    }
});
