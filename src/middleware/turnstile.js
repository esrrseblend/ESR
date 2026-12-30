async function verifyTurnstileDetailed(token) {
    if (
        !process.env.TURNSTILE_SECRET_KEY ||
        !process.env.TURNSTILE_EXPECTED_HOSTNAME ||
        typeof token !== "string" ||
        token.length === 0 ||
        token.length > 2048
    ) {
        return { success: false, reason: "missing_or_invalid_token" };
    }

    try {
        const body = new URLSearchParams({
            secret: process.env.TURNSTILE_SECRET_KEY,
            response: token
        });

        const response = await fetch(
            "https://challenges.cloudflare.com/turnstile/v0/siteverify",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/x-www-form-urlencoded"
                },
                body,
                signal: AbortSignal.timeout(5000)
            }
        );

        if (!response.ok) {
            return { success: false, reason: "siteverify_unavailable" };
        }

        const result = await response.json();

        if (result.success !== true) {
            const codes = Array.isArray(result["error-codes"])
                ? result["error-codes"].filter(code =>
                    typeof code === "string" && /^[a-z0-9-]{1,64}$/i.test(code)
                ).slice(0, 4)
                : [];
            return { success: false, reason: "siteverify_rejected", codes };
        }

        if (result.hostname !== process.env.TURNSTILE_EXPECTED_HOSTNAME) {
            return { success: false, reason: "hostname_mismatch" };
        }

        if (result.action !== "esr_bypass") {
            return { success: false, reason: "action_mismatch" };
        }

        return { success: true };
    } catch {
        return { success: false, reason: "siteverify_unavailable" };
    }
}

async function verifyTurnstile(token) {
    const result = await verifyTurnstileDetailed(token);
    return result.success;
}

async function requireTurnstile(req, res, next) {
    const result = await verifyTurnstileDetailed(req.body?.turnstileToken);

    if (!result.success) {
        if (result.reason === "siteverify_unavailable") {
            return res.status(503).json({
                success: false,
                code: "VERIFICATION_SERVICE_UNAVAILABLE",
                error: "ESR could not reach Cloudflare. Check your connection and try again."
            });
        }

        if (result.reason === "hostname_mismatch") {
            return res.status(403).json({
                success: false,
                code: "VERIFICATION_HOSTNAME_MISMATCH",
                error: "Cloudflare verified this challenge for a different hostname. The ESR owner needs to check the Turnstile allowed hostnames and expected hostname."
            });
        }

        if (result.reason === "action_mismatch") {
            return res.status(403).json({
                success: false,
                code: "VERIFICATION_ACTION_MISMATCH",
                error: "Cloudflare returned an unexpected verification action. Please contact the ESR owner."
            });
        }

        const codeText = result.codes?.length
            ? ` (${result.codes.join(", ")})`
            : "";

        return res.status(403).json({
            success: false,
            code: "VERIFICATION_REJECTED",
            error: `Cloudflare rejected this verification${codeText}. Tap Check link and complete a fresh check.`
        });
    }

    next();
}

module.exports = { requireTurnstile, verifyTurnstile, verifyTurnstileDetailed };
