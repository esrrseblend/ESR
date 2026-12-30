const ALLOWED_ENVIRONMENTS = new Set([
    "development",
    "test",
    "production"
]);

function validateEnvironment(env = process.env) {
    const nodeEnv = env.NODE_ENV || "development";

    if (!ALLOWED_ENVIRONMENTS.has(nodeEnv)) {
        throw new Error("NODE_ENV must be development, test, or production.");
    }

    const port = Number(env.PORT || 3000);

    if (!Number.isInteger(port) || port < 1 || port > 65535) {
        throw new Error("PORT must be a valid port between 1 and 65535.");
    }

    if (nodeEnv === "production") {
        const required = [
            "TURNSTILE_SITE_KEY",
            "TURNSTILE_SECRET_KEY",
            "TURNSTILE_EXPECTED_HOSTNAME"
        ];

        for (const key of required) {
            if (typeof env[key] !== "string" || !env[key].trim()) {
                throw new Error(`Missing required production setting: ${key}`);
            }
        }

        const hostname = env.TURNSTILE_EXPECTED_HOSTNAME.trim();

        const validHostname =
            hostname.length <= 253 &&
            /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(hostname);

        if (!validHostname) {
            throw new Error("TURNSTILE_EXPECTED_HOSTNAME must be a valid domain name.");
        }
    }

    return Object.freeze({ nodeEnv, port });
}

module.exports = { validateEnvironment };
