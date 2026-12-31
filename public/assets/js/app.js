const form = document.getElementById("bypassForm");
const input = document.getElementById("urlInput");
const submitButton = document.getElementById("bypassButton");
const buttonText = document.getElementById("buttonText");
const statusMessage = document.getElementById("statusMessage");
const resultCard = document.getElementById("resultCard");
const resultHeading = document.getElementById("resultHeading");
const destinationLink = document.getElementById("destinationLink");
const openButton = document.getElementById("openButton");
const turnstileContainer = document.getElementById("turnstileWidget");

document.getElementById("year").textContent = String(new Date().getFullYear());

let turnstileWidgetId = null;
let turnstileLoadPromise = null;
let verificationPending = false;
let processing = false;

function setStatus(message = "", isError = false) {
    statusMessage.textContent = message;
    statusMessage.classList.toggle("error", isError);
}

function parsePublicUrl(value) {
    let parsed;

    try {
        parsed = new URL(value.trim());
    } catch {
        throw new Error("Enter a complete link, including http:// or https://.");
    }

    if (!["http:", "https:"].includes(parsed.protocol)) {
        throw new Error("Only public HTTP and HTTPS links are supported.");
    }

    if (parsed.username || parsed.password) {
        throw new Error("Links containing a username or password are not supported.");
    }

    return parsed;
}

document.getElementById("pasteButton").addEventListener("click", async () => {
    try {
        const text = await navigator.clipboard.readText();
        if (!text.trim()) {
            setStatus("Your clipboard is empty.", true);
            return;
        }

        input.value = text.trim();
        input.focus();
        setStatus("Link pasted.");
    } catch {
        setStatus("Clipboard access isn’t available. Paste into the field instead.", true);
        input.focus();
    }
});

document.getElementById("clearButton").addEventListener("click", () => {
    input.value = "";
    resultCard.hidden = true;
    verificationPending = false;
    turnstileContainer.hidden = true;

    if (window.turnstile && turnstileWidgetId !== null) {
        window.turnstile.reset(turnstileWidgetId);
    }

    setStatus();
    input.focus();
});

async function copyText(value) {
    if (navigator.clipboard?.writeText && window.isSecureContext) {
        await navigator.clipboard.writeText(value);
        return;
    }

    const temporary = document.createElement("textarea");
    temporary.value = value;
    temporary.setAttribute("readonly", "");
    temporary.style.position = "fixed";
    temporary.style.opacity = "0";
    document.body.appendChild(temporary);
    temporary.select();

    const copied = document.execCommand("copy");
    temporary.remove();
    if (!copied) throw new Error("Clipboard unavailable");
}

document.getElementById("copyButton").addEventListener("click", async () => {
    try {
        await copyText(destinationLink.href);
        setStatus("Destination copied.");
    } catch {
        setStatus("Couldn’t copy automatically. Select the address to copy it.", true);
    }
});

function loadTurnstileScript() {
    if (window.turnstile) return Promise.resolve(window.turnstile);
    if (turnstileLoadPromise) return turnstileLoadPromise;

    turnstileLoadPromise = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        // Cloudflare warns when ready() is used with an async or deferred api.js script.
        script.async = false;
        script.onload = () => {
            if (window.turnstile) resolve(window.turnstile);
            else reject(new Error("Could not load verification. Please retry."));
        };
        script.onerror = () => reject(new Error("Could not load verification. Please retry."));
        document.head.appendChild(script);
    }).catch(error => {
        turnstileLoadPromise = null;
        throw error;
    });

    return turnstileLoadPromise;
}

async function ensureTurnstileWidget() {
    const api = await loadTurnstileScript();

    await new Promise((resolve, reject) => {
        api.ready(() => {
            if (turnstileWidgetId !== null) {
                resolve();
                return;
            }

            fetch("/api/config", { cache: "no-store" })
                .then(response => {
                    if (!response.ok) throw new Error("Could not load verification settings.");
                    return response.json();
                })
                .then(config => {
                    if (!config.turnstileSiteKey) {
                        throw new Error("Verification is not configured yet.");
                    }

                    turnstileWidgetId = api.render(turnstileContainer, {
                        sitekey: config.turnstileSiteKey,
                        action: "esr_bypass",
                        callback: token => {
                            if (verificationPending && !processing) {
                                processLink(token);
                            }
                        },
                        "expired-callback": () => {
                            verificationPending = false;
                            setStatus("Verification expired. Please try again.", true);
                        },
                        "error-callback": () => {
                            verificationPending = false;
                            setStatus("Verification failed. Please try again.", true);
                        }
                    });
                    resolve();
                })
                .catch(reject);
        });
    });
}

async function processLink(token) {
    if (processing) return;

    processing = true;
    submitButton.disabled = true;
    buttonText.textContent = "Following redirects…";
    resultCard.hidden = true;

    try {
        const controller = new AbortController();
        const timeout = window.setTimeout(() => controller.abort(), 20000);
        let response;
        let data;

        try {
            response = await fetch("/api/bypass", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ url: input.value.trim(), turnstileToken: token }),
                signal: controller.signal
            });
            data = await response.json();
        } catch (error) {
            if (error.name === "AbortError") {
                throw new Error("That took too long. Please try the link again.");
            }
            if (error instanceof SyntaxError) {
                throw new Error("ESR returned an unexpected response. Please try again.");
            }
            throw error;
        } finally {
            window.clearTimeout(timeout);
        }

        if (!response.ok || !data.success) {
            throw new Error(data.error || "Unable to process this link. Please try again.");
        }

        const destination = parsePublicUrl(data.destination);
        if (!Number.isInteger(data.statusCode) || data.statusCode < 100 || data.statusCode > 599) {
            throw new Error("ESR returned an invalid HTTP status.");
        }
        if (!Number.isInteger(data.redirects) || data.redirects < 0) {
            throw new Error("ESR returned an invalid redirect count.");
        }

        destinationLink.href = destination.href;
        destinationLink.textContent = destination.href;
        openButton.href = destination.href;
        document.getElementById("httpStatus").textContent = String(data.statusCode);
        document.getElementById("redirectCount").textContent = String(data.redirects);
        resultHeading.textContent = data.redirects === 0 ? "NO REDIRECT FOUND" : "DESTINATION FOUND";
        resultCard.hidden = false;

        if (data.redirects === 0) {
            setStatus("No public redirect was found. This link may need an interactive step ESR can’t process.");
        } else {
            setStatus();
        }
    } catch (error) {
        setStatus(error.message || "Couldn’t connect to ESR. Please try again.", true);
    } finally {
        processing = false;
        verificationPending = false;
        submitButton.disabled = false;
        buttonText.textContent = "Bypass now";
        turnstileContainer.hidden = true;
        if (window.turnstile && turnstileWidgetId !== null) {
            window.turnstile.reset(turnstileWidgetId);
        }
    }
}

form.addEventListener("submit", async event => {
    event.preventDefault();
    if (processing || verificationPending) return;

    try {
        parsePublicUrl(input.value);
    } catch (error) {
        setStatus(error.message, true);
        input.focus();
        return;
    }

    resultCard.hidden = true;
    verificationPending = true;
    turnstileContainer.hidden = false;
    setStatus("Complete the verification to continue.");

    try {
        await ensureTurnstileWidget();
    } catch (error) {
        verificationPending = false;
        turnstileContainer.hidden = true;
        setStatus(error.message || "Could not start verification.", true);
    }
});

function openIncomingLink() {
    const params = new URLSearchParams(window.location.search);
    const incomingUrl = params.get("url");
    if (!incomingUrl) return;

    try {
        input.value = parsePublicUrl(incomingUrl).href;
        window.history.replaceState(null, "", window.location.pathname + window.location.hash);
        document.getElementById("bypass").scrollIntoView({ behavior: "smooth", block: "center" });
        window.setTimeout(() => form.requestSubmit(), 0);
    } catch {
        setStatus("The link sent to ESR is invalid or unsupported.", true);
        input.focus();
    }
}

const modeTabs = [...document.querySelectorAll(".mode-tab")];

for (const tab of modeTabs) {
    tab.addEventListener("click", () => {
        for (const candidate of modeTabs) {
            const selected = candidate === tab;
            candidate.classList.toggle("is-active", selected);
            candidate.setAttribute("aria-selected", String(selected));
            document.getElementById(candidate.getAttribute("aria-controls")).hidden = !selected;
        }
    });
}

const menuButton = document.getElementById("menuButton");
const siteNav = document.getElementById("siteNav");

menuButton.addEventListener("click", () => {
    const isOpen = menuButton.getAttribute("aria-expanded") === "true";
    menuButton.setAttribute("aria-expanded", String(!isOpen));
    menuButton.setAttribute("aria-label", isOpen ? "Open menu" : "Close menu");
    siteNav.classList.toggle("is-open", !isOpen);
});

siteNav.addEventListener("click", event => {
    if (!event.target.closest("a")) return;
    siteNav.classList.remove("is-open");
    menuButton.setAttribute("aria-expanded", "false");
    menuButton.setAttribute("aria-label", "Open menu");
});

document.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    siteNav.classList.remove("is-open");
    menuButton.setAttribute("aria-expanded", "false");
    menuButton.setAttribute("aria-label", "Open menu");
});

openIncomingLink();

async function loadSponsor() {
    try {
        const response = await fetch("/api/config", { cache: "no-store" });
        if (!response.ok) return;

        const config = await response.json();
        const name = typeof config.sponsor?.name === "string" ? config.sponsor.name.trim() : "";
        const message = typeof config.sponsor?.message === "string" ? config.sponsor.message.trim() : "";
        let url;

        try {
            url = new URL(config.sponsor?.url);
        } catch {
            return;
        }

        if (!name || !message || !["http:", "https:"].includes(url.protocol)) return;

        document.getElementById("sponsorName").textContent = name;
        document.getElementById("sponsorMessage").textContent = message;
        document.getElementById("sponsorLink").href = url.href;
        document.getElementById("sponsorSlot").hidden = false;
    } catch {
        // Sponsorship is optional; an unavailable config should not affect bypass.
    }
}

loadSponsor();

