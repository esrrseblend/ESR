const { rateLimit } = require("express-rate-limit");

const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 30,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        success: false,
        error: "Too many API requests. Please try again later."
    }
});

const bypassLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 10,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: {
        success: false,
        error: "You've reached the processing limit. Please try again in a minute."
    }
});

module.exports = { apiLimiter, bypassLimiter };


