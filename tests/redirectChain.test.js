const { test } = require("node:test");
const assert = require("node:assert/strict");
const { followRedirects } = require("../src/services/redirectService");

test("follows a normal redirect", async () => {
    let calls = 0;

    const result = await followRedirects(
        "https://example.com/start",
        async () => {
            calls++;

            if (calls === 1) {
                return {
                    statusCode: 302,
                    location: "/destination"
                };
            }

            return {
                statusCode: 200,
                location: null
            };
        }
    );

    assert.equal(result.success, true);
    assert.equal(result.destination, "https://example.com/destination");
    assert.equal(result.redirects, 1);
});

test("detects redirect loops", async () => {
    await assert.rejects(
        followRedirects(
            "https://example.com/start",
            async () => ({
                statusCode: 302,
                location: "/start"
            })
        ),
        /Redirect loop detected/
    );
});

test("enforces the maximum redirect limit", async () => {
    let count = 0;

    await assert.rejects(
        followRedirects(
            "https://example.com/start",
            async () => ({
                statusCode: 302,
                location: `/step-${++count}`
            })
        ),
        /Maximum redirect limit reached/
    );

    assert.equal(count, 9);
});

test("blocks unsafe redirect protocols", async () => {
    await assert.rejects(
        followRedirects(
            "https://example.com/start",
            async () => ({
                statusCode: 302,
                location: "javascript:alert(1)"
            })
        ),
        /Unsafe redirect destination blocked/
    );
});

test("rejects malformed response objects", async () => {
    await assert.rejects(
        followRedirects(
            "https://example.com/start",
            async () => null
        ),
        /Invalid redirect response/
    );
});

test("rejects redirect destinations containing credentials", async () => {
    await assert.rejects(
        followRedirects(
            "https://example.com/start",
            async () => ({
                statusCode: 302,
                location: "https://user:pass@example.com/private"
            })
        ),
        /Unsafe redirect destination blocked/
    );
});

test("rejects non-HTTP redirect protocols", async () => {
    await assert.rejects(
        followRedirects(
            "https://example.com/start",
            async () => ({
                statusCode: 302,
                location: "file:///private"
            })
        ),
        /Unsafe redirect destination blocked/
    );
});

test("rejects invalid HTTP status codes", async () => {
    await assert.rejects(
        followRedirects(
            "https://example.com/start",
            async () => ({
                statusCode: 700,
                location: null
            })
        ),
        /Invalid redirect response/
    );
});

test("rejects non-numeric HTTP status codes", async () => {
    await assert.rejects(
        followRedirects(
            "https://example.com/start",
            async () => ({
                statusCode: "200",
                location: null
            })
        ),
        /Invalid redirect response/
    );
});

test("rejects non-string redirect locations", async () => {
    await assert.rejects(
        followRedirects(
            "https://example.com/start",
            async () => ({
                statusCode: 302,
                location: 123
            })
        ),
        /Invalid redirect response/
    );
});

test("rejects an already-aborted signal", async () => {
    const controller = new AbortController();
    controller.abort(new Error("Link processing deadline exceeded."));

    let calls = 0;

    await assert.rejects(
        followRedirects(
            "https://example.com/start",
            async () => {
                calls++;
                return { statusCode: 200, location: null };
            },
            controller.signal
        ),
        /Link processing deadline exceeded/
    );

    assert.equal(calls, 0);
});

test("stops before the next request when cancellation occurs after a redirect", async () => {
    const controller = new AbortController();
    let calls = 0;

    await assert.rejects(
        followRedirects(
            "https://example.com/start",
            async () => {
                calls++;

                controller.abort(
                    new Error("Link processing deadline exceeded.")
                );

                return {
                    statusCode: 302,
                    location: "/next"
                };
            },
            controller.signal
        ),
        /Link processing deadline exceeded/
    );

    assert.equal(calls, 1);
});

const followRedirectsCancellationTest = require("../src/services/redirectService").followRedirects;

test("does not return success if cancellation occurs while a response is pending", async () => {
    const controller = new AbortController();

    await assert.rejects(
        followRedirectsCancellationTest(
            "https://example.com",
            async () => {
                controller.abort(new Error("Request cancelled."));
                return { statusCode: 200, location: null };
            },
            controller.signal
        ),
        /Request cancelled/
    );
});

test("stops waiting when cancellation occurs during a pending response", async () => {
    const controller = new AbortController();

    const pendingResponse = followRedirectsCancellationTest(
        "https://example.com",
        () => new Promise(() => {}),
        controller.signal
    );

    setImmediate(() => {
        controller.abort(new Error("Request cancelled."));
    });

    await assert.rejects(pendingResponse, /Request cancelled/);
});

test("reports the final HTTP status", async () => {
    const result = await followRedirectsCancellationTest(
        "https://example.com",
        async () => ({ statusCode: 404, location: null })
    );

    assert.equal(result.statusCode, 404);
});
