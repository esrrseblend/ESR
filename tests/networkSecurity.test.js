const { test } = require("node:test");
const assert = require("node:assert/strict");
const { isPublicAddress } = require("../src/utils/networkSecurity");

test("accepts a public IPv4 address", () => {
    assert.equal(isPublicAddress("1.1.1.1"), true);
});

test("rejects IPv4 loopback", () => {
    assert.equal(isPublicAddress("127.0.0.1"), false);
});

test("rejects private IPv4", () => {
    assert.equal(isPublicAddress("192.168.1.1"), false);
});

test("rejects private 10.x IPv4", () => {
    assert.equal(isPublicAddress("10.0.0.1"), false);
});

test("rejects private 172.16 IPv4", () => {
    assert.equal(isPublicAddress("172.16.0.1"), false);
});

test("rejects link-local IPv4", () => {
    assert.equal(isPublicAddress("169.254.1.1"), false);
});

test("rejects IPv4 loopback range", () => {
    assert.equal(isPublicAddress("127.0.0.2"), false);
});

test("rejects IPv6 loopback", () => {
    assert.equal(isPublicAddress("::1"), false);
});

test("rejects IPv4-mapped IPv6", () => {
    assert.equal(isPublicAddress("::ffff:127.0.0.1"), false);
});

test("rejects IPv6 unique-local addresses", () => {
    assert.equal(isPublicAddress("fc00::1"), false);
});

test("rejects IPv6 link-local addresses", () => {
    assert.equal(isPublicAddress("fe80::1"), false);
});

test("rejects IPv6 multicast addresses", () => {
    assert.equal(isPublicAddress("ff02::1"), false);
});

test("rejects invalid addresses", () => {
    assert.equal(isPublicAddress("not-an-ip"), false);
});

test("rejects malformed IPv6", () => {
    assert.equal(isPublicAddress("2001:::1"), false);
});
