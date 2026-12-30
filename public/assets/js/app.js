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
const copyButton = document.getElementById("copyButton");

document.getElementById("year").textContent = new Date().getFullYear();

let turnstileWidgetId = null;
let turnstileLoading = false;
let processing = false;
let verificationPending = false;

function setStatus(message, isError = false) {
  statusMessage.textContent = message;
  statusMessage.classList.toggle("error", isError);
}

function readableTurnstileError(code) {
  const normalized = String(code || "");
  if (normalized === "110200") return "This ESR domain is not allowed by the Turnstile widget. The site owner must add esr-jwr8.onrender.com to its allowed hostnames.";
  if (normalized === "110100" || normalized === "110110" || normalized === "400020" || normalized === "400070") return "The Turnstile site key is invalid or disabled. Please tell the ESR site owner.";
  if (normalized === "200500") return "Cloudflare’s verification frame could not load. Allow challenges.cloudflare.com in your browser or content blocker, then reload.";
  if (normalized === "200100") return "Your device clock or cached verification data may be incorrect. Check the clock and reload ESR.";
  if (normalized.startsWith("300") || normalized.startsWith("600")) return "Cloudflare could not verify this browser. Update your browser and try again without private browsing or content-blocking extensions.";
  return normalized ? `Cloudflare verification error ${normalized}. Reload ESR and try once more.` : "Cloudflare verification could not start. Check your connection and reload.";
}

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

document.getElementById("pasteButton").addEventListener("click", async () => {
  try {
    if (!navigator.clipboard?.readText) throw new Error("Clipboard unavailable");
    const pasted = await navigator.clipboard.readText();
    if (!pasted.trim()) {
      setStatus("Your clipboard is empty.", true);
      return;
    }
    input.value = pasted.trim();
    input.focus();
    setStatus("Link pasted.");
  } catch {
    setStatus("Clipboard access is blocked here. You can paste directly into the link field.", true);
    input.focus();
  }
});

document.getElementById("clearButton").addEventListener("click", () => {
  input.value = "";
  resultCard.hidden = true;
  verificationPending = false;
  if (window.turnstile && turnstileWidgetId !== null) window.turnstile.reset(turnstileWidgetId);
  turnstileContainer.hidden = true;
  setStatus("");
  input.focus();
});

copyButton.addEventListener("click", async () => {
  try {
    await copyText(destinationLink.href);
    setStatus("Destination copied.");
  } catch {
    setStatus("Could not copy automatically. Press and hold the destination to copy it.", true);
  }
});

async function processLink(token) {
  if (processing || !verificationPending) return;
  processing = true;
  bypassButton.disabled = true;
  buttonText.textContent = "Checking link…";
  resultCard.hidden = true;

  try {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 20000);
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
      if (error.name === "AbortError") throw new Error("Processing took too long. Please try again.");
      if (error instanceof SyntaxError) throw new Error("ESR returned an unexpected response. Please try again.");
      throw error;
    } finally {
      window.clearTimeout(timeoutId);
    }

    if (!response.ok || !data.success) throw new Error(data.error || "Unable to process this link.");
    if (typeof data.destination !== "string") throw new Error("ESR returned an invalid destination.");
    const destination = new URL(data.destination);
    if (!["http:", "https:"].includes(destination.protocol)) throw new Error("This destination type is not supported.");
    if (!Number.isInteger(data.statusCode) || data.statusCode < 100 || data.statusCode > 599) throw new Error("ESR returned an invalid HTTP status.");
    if (!Number.isInteger(data.redirects) || data.redirects < 0) throw new Error("ESR returned an invalid redirect count.");

    destinationLink.href = destination.href;
    destinationLink.textContent = destination.href;
    openButton.href = destination.href;
    httpStatus.textContent = String(data.statusCode);
    redirectCount.textContent = String(data.redirects);
    resultCard.hidden = false;

    const submitted = new URL(input.value.trim()).href;
    const noRedirect = data.redirects === 0 && destination.href === submitted;
    resultHeading.textContent = noRedirect ? "NO REDIRECT FOUND" : "DESTINATION FOUND";
    setStatus(noRedirect ? "This link may use an interactive provider flow ESR does not currently support." : "");
  } catch (error) {
    setStatus(error.message || "A connection error occurred. Please try again.", true);
  } finally {
    processing = false;
    verificationPending = false;
    bypassButton.disabled = false;
    buttonText.textContent = "Check link";
    turnstileContainer.hidden = true;
    if (window.turnstile && turnstileWidgetId !== null) window.turnstile.reset(turnstileWidgetId);
  }
}

async function renderTurnstile() {
  if (!window.turnstile) return;
  if (turnstileWidgetId !== null) {
    window.turnstile.reset(turnstileWidgetId);
    return;
  }
  try {
    const response = await fetch("/api/config", { cache: "no-store" });
    if (!response.ok) throw new Error("Could not load verification settings.");
    const config = await response.json();
    if (!config.turnstileSiteKey) throw new Error("Verification is not configured. Please tell the ESR site owner.");

    window.turnstile.ready(() => {
      try {
        turnstileWidgetId = window.turnstile.render("#turnstileWidget", {
          sitekey: config.turnstileSiteKey,
          action: "esr_bypass",
          theme: "auto",
          size: "flexible",
          retry: "auto",
          callback: token => {
            if (verificationPending && !processing) processLink(token);
          },
          "expired-callback": () => {
            verificationPending = false;
            setStatus("Verification expired. Tap Check link to get a fresh check.", true);
          },
          "timeout-callback": () => {
            verificationPending = false;
            setStatus("Verification timed out. Tap Check link to try again.", true);
          },
          "error-callback": code => {
            verificationPending = false;
            setStatus(readableTurnstileError(code), true);
            return false;
          }
        });
      } catch {
        verificationPending = false;
        setStatus("Could not create the verification widget. Reload ESR and try again.", true);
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
  const previousScript = document.getElementById("esr-turnstile-script");
  if (previousScript) previousScript.remove();
  const script = document.createElement("script");
  script.id = "esr-turnstile-script";
  script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
  script.async = true;
  script.defer = true;
  script.addEventListener("load", () => {
    turnstileLoading = false;
    renderTurnstile();
  }, { once: true });
  script.addEventListener("error", () => {
    turnstileLoading = false;
    verificationPending = false;
    turnstileContainer.hidden = true;
    setStatus("Could not load Cloudflare verification. Check that challenges.cloudflare.com is allowed, then reload.", true);
  }, { once: true });
  document.head.appendChild(script);
}

function getValidInput() {
  const value = input.value.trim();
  if (!value) {
    setStatus("Paste a link first.", true);
    input.focus();
    return null;
  }
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    setStatus("Enter a complete link beginning with https:// or http://.", true);
    input.focus();
    return null;
  }
  if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password) {
    setStatus("Use a public HTTP or HTTPS link without embedded login credentials.", true);
    input.focus();
    return null;
  }
  return parsed.href;
}

form.addEventListener("submit", event => {
  event.preventDefault();
  if (processing || verificationPending) return;
  const validUrl = getValidInput();
  if (!validUrl) return;
  input.value = validUrl;
  resultCard.hidden = true;
  setStatus("Complete the check below to continue.");
  verificationPending = true;
  turnstileContainer.hidden = false;
  loadTurnstile();
});

function openIncomingLink() {
  const incoming = new URLSearchParams(window.location.search).get("url");
  if (!incoming) return;
  try {
    const parsed = new URL(incoming);
    if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password) throw new Error();
    input.value = parsed.href;
    setStatus("Link received. Complete the security check to continue.");
    document.getElementById("tool").scrollIntoView({ behavior: "smooth", block: "center" });
    window.setTimeout(() => form.requestSubmit(), 0);
  } catch {
    setStatus("The userscript supplied an invalid or unsupported link.", true);
    input.focus();
  }
}

async function loadProviders() {
  const summary = document.getElementById("providerSummary");
  const list = document.getElementById("providerList");
  try {
    const response = await fetch("/api/providers", { headers: { Accept: "application/json" }, cache: "no-store" });
    if (!response.ok) throw new Error();
    const data = await response.json();
    if (!data.success || !Array.isArray(data.providers)) throw new Error();
    const providers = data.providers.filter(item => item && typeof item.name === "string");
    if (!providers.length) {
      summary.textContent = "No provider-specific adapters are active yet. Standard redirects and simple page redirects are checked.";
      return;
    }
    summary.textContent = `${providers.length} provider integration${providers.length === 1 ? "" : "s"} available.`;
    for (const provider of providers) {
      const chip = document.createElement("span");
      chip.className = "provider-chip";
      chip.textContent = provider.name;
      list.appendChild(chip);
    }
  } catch {
    summary.textContent = "Integration status is temporarily unavailable.";
  }
}

openIncomingLink();
loadProviders();
