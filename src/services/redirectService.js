const dns = require("node:dns").promises;
const net = require("node:net");
const http = require("node:http");
const https = require("node:https");
const { isPublicAddress } = require("../utils/networkSecurity");

const MAX_REDIRECTS = 8;
const MAX_HTML_BYTES = 64 * 1024;
const TIMEOUT_MS = 7000;
const TOTAL_TIMEOUT_MS = 15000;

function abortError(signal) {
    return signal.reason instanceof Error
        ? signal.reason
        : new Error("Link processing deadline exceeded.");
}

function withAbort(promise, signal) {
    if (signal.aborted) {
        return Promise.reject(abortError(signal));
    }

    return new Promise((resolve, reject) => {
        const cleanup = () => signal.removeEventListener("abort", onAbort);
        const onAbort = () => {
            cleanup();
            reject(abortError(signal));
        };

        signal.addEventListener("abort", onAbort, { once: true });

        Promise.resolve(promise).then(
            value => {
                cleanup();
                resolve(value);
            },
            error => {
                cleanup();
                reject(error);
            }
        );
    });
}

async function resolvePublicAddress(hostname, signal) {
    const family = net.isIP(hostname);

    if (family) {
        if (!isPublicAddress(hostname)) {
            throw new Error("Private or reserved network address blocked.");
        }

        return [{ address: hostname, family }];
    }

    const addresses = await withAbort(
        dns.lookup(hostname, { all: true, verbatim: true }),
        signal
    );

    if (
        !addresses.length ||
        addresses.some(item => !isPublicAddress(item.address))
    ) {
        throw new Error("Hostname resolved to an unsafe network address.");
    }

    return addresses;
}

function decodeHtmlEntities(value) {
    return value
        .replace(/&amp;/gi, "&")
        .replace(/&quot;/gi, '"')
        .replace(/&#39;|&apos;/gi, "'")
        .replace(/&#x([0-9a-f]{1,6});/gi, (_, code) =>
            String.fromCodePoint(Number.parseInt(code, 16))
        )
        .replace(/&#([0-9]{1,7});/g, (_, code) =>
            String.fromCodePoint(Number.parseInt(code, 10))
        )
        .replace(/\\\//g, "/")
        .trim();
}

function extractMetaRefresh(html) {
    const tags = html.match(/<meta\b[^>]*>/gi) || [];

    for (const tag of tags) {
        const equiv = tag.match(/\bhttp-equiv\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
        const content = tag.match(/\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
        const equivValue = (equiv?.[1] ?? equiv?.[2] ?? equiv?.[3] ?? "").trim();

        if (equivValue.toLowerCase() !== "refresh" || !content) {
            continue;
        }

        const contentValue = content[1] ?? content[2] ?? content[3] ?? "";
        const target = contentValue.match(/(?:^|;)\s*url\s*=\s*(.+)$/i);

        if (target) {
            const value = target[1].trim().replace(/^["']|["']$/g, "");
            if (value) return decodeHtmlEntities(value);
        }
    }

    return null;
}

function extractScriptRedirect(html) {
    const patterns = [
        /\b(?:window\s*\.\s*)?location\s*\.\s*(?:assign|replace)\s*\(\s*(['"])(.*?)\1/i,
        /\b(?:window\s*\.\s*)?location\s*(?:\.\s*href)?\s*=\s*(['"])(.*?)\1/i,
        /\btop\s*\.\s*location\s*(?:\.\s*href)?\s*=\s*(['"])(.*?)\1/i
    ];

    for (const pattern of patterns) {
        const match = html.match(pattern);
        if (match?.[2]) return decodeHtmlEntities(match[2]);
    }

    return null;
}

function extractClientRedirect(html) {
    return extractMetaRefresh(html) || extractScriptRedirect(html);
}

function requestHeaders(url, addresses, signal) {
    if (signal.aborted) {
        return Promise.reject(abortError(signal));
    }

    const transport = url.protocol === "https:" ? https : http;
    const selected = addresses[0];

    return new Promise((resolve, reject) => {
        let settled = false;

        const request = transport.request(url, {
            method: "GET",
            agent: false,
            maxHeaderSize: 16 * 1024,
            headers: {
                "User-Agent": "ESR-LinkProcessor/1.0",
                "Range": "bytes=0-" + (MAX_HTML_BYTES - 1)
            },
            family: selected.family,
            lookup: (hostname, options, callback) => {
                if (options && options.all) {
                    callback(null, addresses);
                } else {
                    callback(null, selected.address, selected.family);
                }
            }
        }, response => {
            const statusCode = response.statusCode;
            const location = response.headers.location || null;
            const contentType = response.headers["content-type"] || "";
            const isHtml =
                typeof statusCode === "number" &&
                statusCode >= 200 &&
                statusCode < 300 &&
                /(?:text\/html|application\/xhtml\+xml)/i.test(contentType);

            const result = { statusCode, location, clientLocation: null };

            if (!isHtml) {
                response.destroy();
                finish(null, result);
                return;
            }

            const chunks = [];
            let received = 0;

            response.on("data", chunk => {
                const remaining = MAX_HTML_BYTES - received;
                const piece = chunk.length > remaining
                    ? chunk.subarray(0, remaining)
                    : chunk;

                if (piece.length) {
                    chunks.push(piece);
                    received += piece.length;
                }

                if (received >= MAX_HTML_BYTES) {
                    result.clientLocation = extractClientRedirect(
                        Buffer.concat(chunks).toString("utf8")
                    );
                    finish(null, result);
                    response.destroy();
                }
            });

            response.on("end", () => {
                result.clientLocation = extractClientRedirect(
                    Buffer.concat(chunks).toString("utf8")
                );
                finish(null, result);
            });

            response.on("aborted", () => {
                finish(new Error("Destination response was interrupted."));
            });
        });

        function finish(error, result) {
            if (settled) return;

            settled = true;
            signal.removeEventListener("abort", onAbort);

            if (error) {
                reject(error);
            } else {
                resolve(result);
            }
        }

        function onAbort() {
            request.destroy(abortError(signal));
        }

        signal.addEventListener("abort", onAbort, { once: true });

        request.setTimeout(TIMEOUT_MS, () => {
            request.destroy(new Error("Destination request timed out."));
        });

        request.on("error", error => finish(error));
        request.end();
    });
}

async function followRedirects(input, getResponse, signal) {
    let current;

    try {
        current = new URL(input);
    } catch {
        throw new Error("Invalid URL.");
    }

    if (!["http:", "https:"].includes(current.protocol)) {
        throw new Error("Only HTTP and HTTPS links are supported.");
    }

    if (current.username || current.password) {
        throw new Error("URLs containing credentials are not supported.");
    }

    const visited = new Set();
    let redirects = 0;

    while (true) {
        if (signal?.aborted) {
            throw abortError(signal);
        }

        const normalized = current.toString();

        if (visited.has(normalized)) {
            throw new Error("Redirect loop detected.");
        }

        visited.add(normalized);

        const response = signal
            ? await withAbort(getResponse(current), signal)
            : await getResponse(current);

        if (signal?.aborted) {
            throw abortError(signal);
        }

        if (
            !response ||
            typeof response !== "object" ||
            !Number.isInteger(response.statusCode) ||
            response.statusCode < 100 ||
            response.statusCode > 599 ||
            (response.location !== null && typeof response.location !== "string") ||
            (response.clientLocation !== undefined &&
                response.clientLocation !== null &&
                typeof response.clientLocation !== "string")
        ) {
            throw new Error("Invalid redirect response.");
        }

        const redirectCodes = [301, 302, 303, 307, 308];
        const httpLocation =
            redirectCodes.includes(response.statusCode) && response.location
                ? response.location
                : null;
        const nextLocation = httpLocation || response.clientLocation;

        if (!nextLocation) {
            return {
                success: true,
                destination: normalized,
                statusCode: response.statusCode,
                redirects
            };
        }

        if (redirects >= MAX_REDIRECTS) {
            throw new Error("Maximum redirect limit reached.");
        }

        let next;

        try {
            next = new URL(nextLocation, current);
        } catch {
            throw new Error("Invalid redirect destination.");
        }

        if (
            !["http:", "https:"].includes(next.protocol) ||
            next.username ||
            next.password
        ) {
            throw new Error("Unsafe redirect destination blocked.");
        }

        current = next;
        redirects++;
    }
}

async function processRedirect(input) {
    const controller = new AbortController();

    const deadline = setTimeout(() => {
        controller.abort(
            new Error("Link processing deadline exceeded.")
        );
    }, TOTAL_TIMEOUT_MS);

    try {
        return await followRedirects(input, async current => {
            const addresses = await resolvePublicAddress(
                current.hostname,
                controller.signal
            );

            return requestHeaders(
                current,
                addresses,
                controller.signal
            );
        }, controller.signal);
    } finally {
        clearTimeout(deadline);
    }
}

module.exports = { processRedirect, followRedirects };
