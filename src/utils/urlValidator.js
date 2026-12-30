const net = require("node:net");
const { isPublicAddress } = require("./networkSecurity");

function validateUrl(input) {
    if (typeof input !== "string" || input.length === 0 || input.length > 2048) {
        return { valid: false, error: "Invalid URL." };
    }

    let url;

    try {
        url = new URL(input.trim());
    } catch {
        return { valid: false, error: "Please enter a valid URL." };
    }

    if (!["http:", "https:"].includes(url.protocol)) {
        return { valid: false, error: "Only HTTP and HTTPS links are supported." };
    }

    if (url.username || url.password) {
        return { valid: false, error: "URLs containing credentials are not supported." };
    }

    const hostname = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");

    if (
        hostname === "localhost" ||
        hostname.endsWith(".localhost") ||
        hostname.endsWith(".local") ||
        hostname.endsWith(".internal")
    ) {
        return { valid: false, error: "Local network addresses are not supported." };
    }

    if (net.isIP(hostname) && !isPublicAddress(hostname)) {
        return { valid: false, error: "Private or reserved IP addresses are not supported." };
    }

    return {
        valid: true,
        url: url.toString(),
        hostname
    };
}

module.exports = { validateUrl };
