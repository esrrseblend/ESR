const form = document.getElementById("bypassForm");
const input = document.getElementById("urlInput");
const bypassButton = document.getElementById("bypassButton");
const buttonText = document.getElementById("buttonText");
const statusMessage = document.getElementById("statusMessage");
const resultCard = document.getElementById("resultCard");
const resultHeading = document.getElementById("resultHeading");
const destinationLink = document.getElementById("destinationLink");
const httpStatus = document.getElementById("httpStatus");
const redirectCount = document.getElementById("redirectCount");
const openButton = document.getElementById("openButton");
const turnstileContainer = document.getElementById("turnstileWidget");

document.getElementById("year").textContent = new Date().getFullYear();

let turnstileWidgetId = null;
let turnstileLoading = false;
let processing = false;
let verificationPending = false;

function setStatus(message, isError = false) {
    statusMessage.textContent = message;
    statusMessage.classList.toggle("error", isError);
}

turnstileContainer.hidden = true;

document.getElementById("pasteButton").addEventListener("click", async () => {
    try {
        if (!navigator.clipboard?.readText) {
            throw new Error("Clipboard unavailable");
        }

        const pasted = await navigator.clipboard.readText();
        if (!pasted.trim()) {
            setStatus("Your clipboard is empty.", true);
            return;
        }

        input.value = pasted.trim();
        input.focus();
        setStatus("Link pasted.");
    } catch {
        setStatus("Clipboard access unavailable. You can paste directly into the field.", true);
        input.focus();
    }
});

document.getElementById("clearButton").addEventListener("click", () => {
    input.value = "";
    resultCard.hidden = true;
    verificationPending = false;
    hideVerification();
    setStatus("");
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

    if (!copied) {
        throw new Error("Clipboard unavailable");
    }
}

document.getElementById("copyButton").addEventListener("click", async () => {
    try {
        await copyText(destinationLink.href);
        setStatus("Destination copied.");
    } catch {
        setStatus("Could not copy automatically. Select the destination to copy it.", true);
    }
});

function hideVerification() {
    turnstileContainer.hidden = true;

    if (window.turnstile && turnstileWidgetId !== null) {
        window.turnstile.reset(turnstileWidgetId);
    }
}

async function processLink(token) {
    if (processing) return;

    processing = true;
    bypassButton.disabled = true;
    buttonText.textContent = "Checking link...";
    resultCard.hidden = true;

    try {
        const controller = new AbortController();
        const requestTimeout = window.setTimeout(() => controller.abort(), 20000);

        let response;
        let data;

        try {
            response = await fetch("/api/bypass", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    url: input.value.trim(),
                    turnstileToken: token
                }),
                signal: controller.signal
            });

            data = await response.json();
        } catch (error) {
            if (error.name === "AbortError") {
                throw new Error("Processing took too long. Please try again.");
            }

            if (error instanceof SyntaxError) {
                throw new Error("ESR returned an unexpected response. Please try again.");
            }

            throw error;
        } finally {
            window.clearTimeout(requestTimeout);
        }

        if (!response.ok || !data.success) {
            throw new Error(data.error || "Unable to process this link. Please try again.");
        }

        if (typeof data.destination !== "string") {
            throw new Error("ESR returned an invalid destination.");
        }

        const destination = new URL(data.destination);

        if (!["http:", "https:"].includes(destination.protocol)) {
            throw new Error("This destination type is not supported.");
        }

        destinationLink.href = destination.href;
        destinationLink.textContent = destination.href;
        if (!Number.isInteger(data.statusCode) || data.statusCode < 100 || data.statusCode > 599) {
            throw new Error("ESR returned an invalid HTTP status.");
        }

        if (!Number.isInteger(data.redirects) || data.redirects < 0) {
            throw new Error("ESR returned an invalid redirect count.");
        }

        openButton.href = destination.href;
        httpStatus.textContent = String(data.statusCode);
        redirectCount.textContent = String(data.redirects);

        resultCard.hidden = false;

        const submittedUrl = new URL(input.value.trim()).href;
        const noRedirectFound =
            data.redirects === 0 && destination.href === submittedUrl;

        resultHeading.textContent = noRedirectFound
            ? "NO REDIRECT FOUND"
            : "DESTINATION FOUND";

        setStatus(noRedirectFound
            ? "This link may require an interactive provider flow ESR does not support yet."
            : "");
    } catch (error) {
        setStatus(error.message || "A connection error occurred. Please try again.", true);
    } finally {
        processing = false;
        verificationPending = false;
        bypassButton.disabled = false;
        buttonText.textContent = "Find destination";
        hideVerification();
    }
}

async function renderTurnstile() {
    if (turnstileWidgetId !== null || !window.turnstile) return;

    try {
        const response = await fetch("/api/config");
        if (!response.ok) throw new Error("Could not load verification.");

        const config = await response.json();
        if (!config.turnstileSiteKey) {
            throw new Error("Verification is not configured.");
        }

        turnstileWidgetId = window.turnstile.render("#turnstileWidget", {
            sitekey: config.turnstileSiteKey,
            action: "esr_bypass",
            callback: token => {
                if (verificationPending && !processing) {
                    processLink(token);
                }
            },
            "expired-callback": () => {
                setStatus("Verification expired. Please try again.", true);
            },
            "error-callback": () => {
                verificationPending = false;
                setStatus("Verification failed. Please try again.", true);
            }
        });
    } catch (error) {
        verificationPending = false;
        turnstileContainer.hidden = true;
        setStatus(error.message || "Could not start verification.", true);
    }
}

function loadTurnstile() {
    if (window.turnstile) {
        renderTurnstile();
        return;
    }

    if (turnstileLoading) return;
    turnstileLoading = true;

    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.defer = true;

    script.onload = () => {
        turnstileLoading = false;
        renderTurnstile();
    };

    script.onerror = () => {
        turnstileLoading = false;
        verificationPending = false;
        turnstileContainer.hidden = true;
        setStatus("Could not load verification. Please retry.", true);
    };

    document.head.appendChild(script);
}

form.addEventListener("submit", event => {
    event.preventDefault();

    if (processing || verificationPending) return;

    if (!input.value.trim() || !input.reportValidity()) {
        input.focus();
        return;
    }

    let parsed;

    try {
        parsed = new URL(input.value.trim());
    } catch {
        setStatus("Enter a valid link.", true);
        input.focus();
        return;
    }

    if (!["http:", "https:"].includes(parsed.protocol)) {
        setStatus("Only public HTTP and HTTPS links are supported.", true);
        input.focus();
        return;
    }

    resultCard.hidden = true;
    setStatus("Complete the verification to continue.");

    verificationPending = true;
    turnstileContainer.hidden = false;
    loadTurnstile();
});


function openIncomingLink() {
    const incomingUrl = new URLSearchParams(window.location.search).get("url");
    if (!incomingUrl) return;

    try {
        const parsed = new URL(incomingUrl);

        if (
            !["http:", "https:"].includes(parsed.protocol) ||
            parsed.username ||
            parsed.password
        ) {
            throw new Error("Unsupported link.");
        }

        input.value = parsed.href;
        document.getElementById("tool").scrollIntoView({
            behavior: "smooth",
            block: "center"
        });
        setStatus("Link received. Complete the verification to continue.");
        window.setTimeout(() => form.requestSubmit(), 0);
    } catch {
        setStatus("The link from ESR is invalid or unsupported.", true);
        input.focus();
    }
}

openIncomingLink();
// ESR_PROVIDER_DIRECTORY
(() => {
    const providerForm =
        document.querySelector(".tool-section form") ||
        document.querySelector("main form") ||
        document.querySelector("form");

    if (!providerForm || document.getElementById("esrProviderDirectory")) {
        return;
    }

    const anchor = providerForm.closest(".tool-section") ||
        providerForm.parentElement;

    if (!anchor) return;

    const section = document.createElement("section");
    section.id = "esrProviderDirectory";
    section.className = "provider-directory";
    section.setAttribute("aria-labelledby", "esrProviderHeading");

    section.innerHTML = `
        <div class="provider-directory-heading">
            <div>
                <span class="provider-eyebrow">INTEGRATIONS</span>
                <h2 id="esrProviderHeading">Supported providers</h2>
                <p>Services available through official or authorized integrations.</p>
            </div>
            <span class="provider-count" id="esrProviderCount">Loading</span>
        </div>
        <div
            class="provider-grid"
            id="esrProviderList"
            aria-live="polite"
        ></div>
    `;

    anchor.insertAdjacentElement("afterend", section);

    const list = section.querySelector("#esrProviderList");
    const count = section.querySelector("#esrProviderCount");

    function showMessage(message) {
        const paragraph = document.createElement("p");
        paragraph.className = "provider-empty";
        paragraph.textContent = message;
        list.replaceChildren(paragraph);
    }

    async function loadProviders() {
        try {
            const response = await fetch("/api/providers", {
                headers: { Accept: "application/json" },
                cache: "no-store"
            });

            if (!response.ok) {
                throw new Error("Provider request failed.");
            }

            const data = await response.json();

            if (!data.success || !Array.isArray(data.providers)) {
                throw new Error("Invalid provider response.");
            }

            const providers = data.providers.filter(provider =>
                provider &&
                typeof provider.id === "string" &&
                typeof provider.name === "string" &&
                ["official-api", "authorized-interface"].includes(
                    provider.integrationType
                )
            );

            count.textContent = `${providers.length} listed`;

            if (providers.length === 0) {
                showMessage("Provider-specific flows are not configured yet. ESR can still follow standard HTTP and simple page redirects.");
                return;
            }

            const cards = providers.map(provider => {
                const card = document.createElement("article");
                card.className = "provider-card";

                const heading = document.createElement("div");
                heading.className = "provider-card-heading";

                const name = document.createElement("h3");
                name.textContent = provider.name;

                const type = document.createElement("span");
                type.textContent =
                    provider.integrationType === "official-api"
                        ? "Official API"
                        : "Authorized";

                const description = document.createElement("p");
                description.textContent =
                    typeof provider.description === "string" &&
                    provider.description
                        ? provider.description
                        : "Integration available.";

                heading.append(name, type);
                card.append(heading, description);

                return card;
            });

            list.replaceChildren(...cards);
        } catch {
            count.textContent = "Unavailable";
            showMessage("Could not load integrations. Please try again later.");
        }
    }

    loadProviders();
})();
