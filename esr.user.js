// ==UserScript==
// @name         ESR Bypass Userscript
// @namespace    https://esr.local/
// @version      1.0.0
// @description  Open the current link in ESR for bypassing supported redirects.
// @author       ESR
// @match        http://*/*
// @match        https://*/*
// @exclude      http://10.0.0.137:3000/*
// @exclude      http://127.0.0.1:3000/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(() => {
    "use strict";

    if (document.getElementById("esr-floating-button")) return;

    const host = document.createElement("div");
    host.id = "esr-floating-button";
    host.style.cssText = [
        "position:fixed",
        "right:22px",
        "bottom:22px",
        "z-index:2147483647"
    ].join(";");

    const shadow = host.attachShadow({ mode: "closed" });

    const style = document.createElement("style");
    style.textContent = `
        button {
            display:flex;
            align-items:center;
            gap:10px;
            padding:12px 17px;
            border:1px solid #393947;
            border-radius:12px;
            background:#111119;
            color:#fff;
            font:600 14px Arial,sans-serif;
            cursor:pointer;
            box-shadow:0 8px 30px #0006;
            transition:background .18s,border-color .18s,transform .18s;
        }
        button:hover {
            background:#20202d;
            border-color:#7770ff;
            transform:translateY(-2px);
        }
        .logo {
            display:grid;
            place-items:center;
            width:25px;
            height:25px;
            border-radius:7px;
            background:#7568ff;
            font-weight:800;
            font-size:13px;
        }
    `;

    const button = document.createElement("button");
    button.type = "button";
    button.innerHTML = '<span class="logo">E</span><span>Bypass with ESR</span>';

    button.addEventListener("click", () => {
        const destination = new URL("http://10.0.0.137:3000/");
        destination.searchParams.set("url", window.location.href);
        window.open(destination.toString(), "_blank");
    });

    shadow.append(style, button);
    document.documentElement.appendChild(host);
})();

