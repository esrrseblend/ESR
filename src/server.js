require("dotenv").config();

const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const path = require("path");
const { validateEnvironment } = require("./config/environment");
const config = validateEnvironment(process.env);

const { apiLimiter } = require("./middleware/rateLimiter");
const systemRoutes = require("./routes/system");
const bypassRoutes = require("./routes/bypass");
const developerApiRoutes = require("./routes/developerApi");

const app = express();

app.disable("x-powered-by");
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            scriptSrc: ["'self'", "https://challenges.cloudflare.com"],
            frameSrc: ["'self'", "https://challenges.cloudflare.com"],
            connectSrc: ["'self'", "https://challenges.cloudflare.com"]
        }
    }
}));
app.use(express.json({ limit: "10kb" }));

app.use("/api", apiLimiter);
app.use("/api/v1", cors({
    origin: "*",
    methods: ["POST", "OPTIONS"],
    allowedHeaders: ["Content-Type"],
    maxAge: 600
}));
app.get("/api/config", (req, res) => {
    res.json({
        turnstileSiteKey: process.env.TURNSTILE_SITE_KEY || "",
        sponsor: {
            name: process.env.SPONSOR_NAME || "",
            message: process.env.SPONSOR_MESSAGE || "",
            url: process.env.SPONSOR_URL || ""
        }
    });
});

app.use("/api", systemRoutes);
app.use("/api", bypassRoutes);
app.use("/api/v1", developerApiRoutes);

app.use(express.static(path.join(__dirname, "../public")));

app.use((req, res) => {
    res.status(404).json({
        success: false,
        error: "Resource not found."
    });
});

const http = require("node:http");
const PORT = config.port;
const server = http.createServer(app);

server.on("error", error => {
    if (error.code === "EADDRINUSE") {
        console.error(`Port ${PORT} is already in use.`);
    } else {
        console.error("ESR could not start:", error.message);
    }

    process.exitCode = 1;
});

let shuttingDown = false;

function shutdown(signal) {
    if (shuttingDown) return;
    shuttingDown = true;

    console.log(`\n${signal} received. Shutting down ESR...`);

    server.close(error => {
        if (error) {
            console.error("Shutdown error:", error.message);
            process.exitCode = 1;
        } else {
            console.log("ESR stopped cleanly.");
        }
    });

    const forceTimer = setTimeout(() => {
        console.error("Shutdown deadline reached. Closing remaining connections.");
        server.closeAllConnections();
    }, 10000);

    forceTimer.unref();
}

process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));
server.listen(PORT, () => {
    console.log("--------------------------------");
    console.log(process.env.APP_NAME || "ESR");
    console.log("Version:", process.env.APP_VERSION || "unknown");
    console.log("Port:", PORT);
    console.log("Status: Online");
    console.log("--------------------------------");
});

