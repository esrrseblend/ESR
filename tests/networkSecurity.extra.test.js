const { test } = require("node:test");
const assert = require("node:assert/strict");
const { isPublicAddress } = require("../src/utils/networkSecurity");

const blockedAddresses = [
    "0.0.0.0",
    "100.64.0.1",
    "192.0.2.1",
    "198.18.0.1",
    "198.51.100.1",
    "203.0.113.1",
    "224.0.0.1",
    "240.0.0.1",
    "2001:db8::1"
];

for (const address of blockedAddresses) {
    test(`rejects special-purpose address ${address}`, () => {
        assert.equal(isPublicAddress(address), false);
    });
}

test("accepts public IPv6", () => {
    assert.equal(isPublicAddress("2606:4700:4700::1111"), true);
});
