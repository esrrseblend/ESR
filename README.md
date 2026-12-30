# ESR

ESR provides a userscript button that sends the current page to the ESR link processor.

## Install and use

1. Open the [installation page](https://esr.lol/) in Stay or another userscript manager.
2. Install the ESR userscript.
3. On a page you want to process, click **Bypass with ESR**.
4. ESR opens with the page URL filled in and asks you to complete Turnstile verification.
5. Review the destination and choose **Open destination** if you want to visit it.

The userscript sends the page URL only when you click its button. It opens the service at https://esr.lol/. Install the latest script again from the installation page to update it.

## Request flow

The userscript opens ESR with the current address in the url query parameter. The ESR web app reads that value, fills the form, and starts the verification flow. After Turnstile succeeds, the app sends the URL and short-lived Turnstile token to POST /api/bypass. The server verifies the token with Cloudflare, validates the URL, checks network addresses, and follows a bounded number of redirects.

This repository contains the installation page and userscript. The server implementation is maintained separately. There is no user login or password handling in this repository.

## Privacy and security

The page URL is sent to esr.lol only after you click the button. URLs can contain private query values, so avoid sending links with passwords, access tokens, or other private data. The request uses HTTPS. The userscript does not have an automatic remote update setting.
