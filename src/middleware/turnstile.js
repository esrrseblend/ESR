async function verifyTurnstile(token) {
    if (
        !process.env.TURNSTILE_SECRET_KEY ||
        !process.env.TURNSTILE_EXPECTED_HOSTNAME ||
        typeof token !== "string" ||
        token.length === 0 ||
        token.length > 2048
    ) {
        return false;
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

        if (!response.ok) return false;

        const result = await response.json();

        return (
            result.success === true &&
            result.hostname === process.env.TURNSTILE_EXPECTED_HOSTNAME &&
            result.action === "esr_bypass"
        );
    } catch {
        return false;
    }
}

async function requireTurnstile(req, res, next) {
    const token = req.body?.turnstileToken;

    if (!await verifyTurnstile(token)) {
        return res.status(403).json({
            success: false,
            error: "Cloudflare verification failed. Please try again."
        });
    }

    next();
}

module.exports = { requireTurnstile, verifyTurnstile };

