// ==UserScript==
// @name         ESR — Check the link
// @namespace    https://esr-jwr8.onrender.com/
// @version      2.0.0
// @description  Check a page's public redirect destination with ESR.
// @homepageURL  https://esr-jwr8.onrender.com/
// @supportURL   https://esr-jwr8.onrender.com/#developers
// @downloadURL  https://esr-jwr8.onrender.com/esr.user.js
// @updateURL    https://esr-jwr8.onrender.com/esr.user.js
// @match        http://*/*
// @match        https://*/*
// @exclude      https://esr-jwr8.onrender.com/*
// @exclude      http://localhost:3000/*
// @exclude      http://127.0.0.1:3000/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(() => {
    "use strict";

    if (document.getElementById("esr-check-link")) return;

    const root = document.createElement("div");
    root.id = "esr-check-link";
    root.style.cssText = "position:fixed;right:18px;bottom:18px;z-index:2147483647";

    const shadow = root.attachShadow({ mode: "closed" });
    const style = document.createElement("style");
    style.textContent = [
        "button{display:flex;align-items:center;gap:9px;padding:10px 14px;border:1px solid #262822;border-radius:3px;background:#20221f;color:#f8f5ee;font:600 13px Arial,sans-serif;cursor:pointer;box-shadow:0 4px 18px #17181235}",
        "button:hover{background:#e35b35;border-color:#e35b35}",
        ".mark{display:grid;place-items:center;width:22px;height:22px;border-radius:50%;background:#e35b35;color:#fff;font-size:15px}",
        "button:hover .mark{background:#20221f}"
    ].join("");

    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-label", "Check this link with ESR");
    button.innerHTML = '<span class="mark" aria-hidden="true">↗</span><span>Check with ESR</span>';
    button.addEventListener("click", () => {
        const destination = new URL("https://esr-jwr8.onrender.com/");
        destination.searchParams.set("url", window.location.href);
        window.open(destination.href, "_blank", "noopener,noreferrer");
    });

    shadow.append(style, button);
    document.documentElement.appendChild(root);
})();

