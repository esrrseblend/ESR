const express = require("express");
const router = express.Router();

const { validateUrl } = require("../utils/urlValidator");
const { processRedirect } = require("../services/redirectService");
const { requireTurnstile } = require("../middleware/turnstile");
const { bypassLimiter } = require("../middleware/rateLimiter");
const { detectProvider } = require("../services/providerService");

router.post("/bypass", bypassLimiter, requireTurnstile, async (req, res) => {
    const validation = validateUrl(req.body?.url);

    if (!validation.valid) {
        return res.status(400).json({
            success: false,
            error: validation.error
        });
    }

    try {
        const provider = detectProvider(validation.url);
        const result = await processRedirect(validation.url);

        return res.json({
            success: true,
            destination: result.destination,
            statusCode: result.statusCode,
            redirects: result.redirects,
            provider: provider ? {
                id: provider.id,
                name: provider.name,
                integrationType: provider.integrationType,
                description: provider.description
            } : null
        });
    } catch {
        return res.status(422).json({
            success: false,
            error: "Unable to process this link. Please check it and try again."
        });
    }
});

module.exports = router;
