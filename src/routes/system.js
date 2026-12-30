const express = require("express");
const router = express.Router();

router.get("/health", (req, res) => {
    res.set("Cache-Control", "no-store");

    res.status(200).json({
        success: true,
        engine: "ESR",
        version: process.env.APP_VERSION || "unknown",
        status: "online"
    });
});

router.get("/status", (req, res) => {
    res.set("Cache-Control", "no-store");

    res.status(200).json({
        success: true,
        status: "operational",
        services: {
            api: "online",
            linkDiagnostics: "available"
        }
    });
});

module.exports = router;
