const { test } = require("node:test");
const assert = require("node:assert/strict");
const { validateUrl } = require("../src/utils/urlValidator");

test("accepts HTTPS URLs", () => {
    assert.equal(validateUrl("https://example.com").valid, true);
});

test("accepts HTTP URLs", () => {
    assert.equal(validateUrl("http://httpbin.org/get").valid, true);
});

test("rejects JavaScript URLs", () => {
    assert.equal(validateUrl("javascript:alert(1)").valid, false);
});

test("rejects localhost", () => {
    assert.equal(validateUrl("http://localhost:3000").valid, false);
});

test("rejects localhost subdomains", () => {
    assert.equal(validateUrl("http://api.localhost").valid, false);
});

test("rejects local hostnames", () => {
    assert.equal(validateUrl("http://printer.local").valid, false);
});

test("rejects internal hostnames", () => {
    assert.equal(validateUrl("http://service.internal").valid, false);
});

test("rejects private IPv4 addresses", () => {
    assert.equal(validateUrl("http://192.168.1.1").valid, false);
});

test("rejects loopback IPv4 addresses", () => {
    assert.equal(validateUrl("http://127.0.0.1").valid, false);
});

test("rejects link-local IPv4 addresses", () => {
    assert.equal(validateUrl("http://169.254.1.1").valid, false);
});

test("rejects private 172.16 addresses", () => {
    assert.equal(validateUrl("http://172.16.0.1").valid, false);
});

test("rejects private IPv6 addresses", () => {
    assert.equal(validateUrl("http://[::1]").valid, false);
});

test("rejects IPv4-mapped IPv6 addresses", () => {
    assert.equal(validateUrl("http://[::ffff:127.0.0.1]").valid, false);
});

test("rejects URLs containing credentials", () => {
    assert.equal(validateUrl("https://user:pass@example.com").valid, false);
});

test("rejects unsupported protocols", () => {
    assert.equal(validateUrl("ftp://example.com").valid, false);
});

test("rejects empty input", () => {
    assert.equal(validateUrl("").valid, false);
});

test("rejects non-string input", () => {
    assert.equal(validateUrl(null).valid, false);
});

test("rejects URLs exceeding the length limit", () => {
    assert.equal(validateUrl("https://example.com/" + "a".repeat(2050)).valid, false);
});
