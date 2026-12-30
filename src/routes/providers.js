const express = require("express");
const router = express.Router();

const { listProviders } = require("../services/providerService");

router.get("/providers", (req, res) => {
    res.set("Cache-Control", "no-store");

    return res.status(200).json({
        success: true,
        providers: listProviders()
    });
});

module.exports = router;
