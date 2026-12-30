const { processRedirect } = require("../src/services/redirectService");
const { test } = require("node:test");
const assert = require("node:assert/strict");

test("processes a normal public URL", async () => {
    const result = await processRedirect("https://example.com");

    assert.equal(result.success, true);
    assert.equal(result.destination, "https://example.com/");
    assert.equal(result.redirects, 0);
});

test("rejects localhost", async () => {
    await assert.rejects(
        processRedirect("http://localhost:3000"),
        /unsafe network address|Private or reserved/
    );
});

test("rejects unsupported protocols", async () => {
    await assert.rejects(
        processRedirect("ftp://example.com"),
        /Only HTTP and HTTPS/
    );
});

test("rejects URLs containing credentials", async () => {
    await assert.rejects(
        processRedirect("https://user:pass@example.com"),
        /credentials/
    );
});

test("rejects invalid URLs", async () => {
    await assert.rejects(
        processRedirect("not a valid URL"),
        /Invalid URL/
    );
});
