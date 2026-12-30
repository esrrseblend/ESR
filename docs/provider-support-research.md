# Provider support research

Research checked 30 December 2026. This is a working integration map, not a promise that a service is compatible. Providers can change APIs and terms, so check their current documentation before shipping an adapter.

## What the current ESR engine does

The server follows HTTP redirect responses, then checks a small response body for static HTML meta refresh and static JavaScript location redirects. It does not run a browser, execute page JavaScript, pass cookies, sign into accounts, complete surveys, or infer a destination from a provider's page. Provider registry entries are empty, so the UI must report no provider-specific integrations as active.

## Provider findings

| Service | What first-party docs describe | ESR decision |
| --- | --- | --- |
| Linkvertise | The official Full Script API is a publisher tool that turns a creator's outgoing links into monetized Linkvertise links. [Linkvertise docs](https://help.linkvertise.com/hc/en-us/articles/27524089842065-How-do-I-integrate-the-Full-Script-API-on-any-Website) | This does not document an end-user destination-resolution API. Keep generic redirects only unless Linkvertise authorizes a consumer resolver. |
| LootLabs | Its creator API creates links; its Redirect API uses a creator's API token to encrypt a replacement destination for links made with that creator key. [LootLabs Redirect API](https://help.lootlabs.gg/en/article/lootlabs-redirect-api-anti-bypass-9o0tky/) | Creator-key functionality is not a public resolver for arbitrary users' links. Do not ask ESR visitors for a creator token or embed one. |
| Work.ink | Work.ink promotes publisher APIs and SDKs for adding a license layer to a creator's product. [Work.ink](https://work.ink/) | A publisher integration is different from resolving arbitrary shortlinks. No adapter until an official consumer endpoint and its permitted use are documented. |
| Platoboost | Its official docs describe session links and publisher SDK key validation tied to a service and public key. [Platoboost API docs](https://platoboost.app/docs/api) and [quick start](https://platoboost.app/docs/quick-start) | Those APIs support a publisher's own key system; they do not establish a general link resolver. Do not guess session IDs or automate checkpoints. |
| AdMaven | The publisher API creates content-locker links using a publisher API token. [AdMaven content locker API](https://publishers-help.ad-maven.com/en/article/admaven-content-locker-api-documentation-11q0a5r/) | Creation API, not an end-user resolution API. No arbitrary-link adapter documented. |
| Rekonise | Rekonise says unlocks are validated on its servers. Its Terms prohibit interfering with the service or trying to bypass its limits or unlock checks. [Rekonise](https://www.rekonise.com/) and [Terms](https://www.rekonise.com/terms) | Do not implement an unlock-check bypass. A normal HTTP redirect that the service itself returns can still be followed by the generic engine. |
| Hydrogen | No current first-party consumer resolver documentation was confirmed in this research. | Leave unsupported until an official, authorized interface is identified. |
| Bacon Bypass and Skipped | Their public pages describe bypass products, but this research did not find first-party protocol documentation that ESR can rely on. | Do not copy their private endpoints, tokens, or implementation. Add a provider only from official documentation or written authorization. |
| Izen | Izen describes its own browser service and terms for its service/API. [Izen Terms](https://izen.lol/terms) | Do not call or rehost Izen's API. Keep ESR independent. |

## Integration gate

Before adding a provider adapter, require all of the following:

1. First-party documentation for a supported public or publisher-authorized API.
2. A clear explanation of whose credentials or keys are required and where they stay.
3. A provider-specific test fixture that contains no live account tokens, cookies, or private links.
4. Host validation and redirect safety matching ESR's SSRF protections.
5. A truthful UI label that distinguishes an active integration from generic redirect handling.
6. A fallback result when a provider uses an interactive challenge, session, login, or changing client-side protocol.

Do not store visitor account credentials or session cookies. Keep any publisher API key server-side in the deployment environment, never in the browser bundle, userscript, Git history, or .env.example.

## Turnstile verification notes

Turnstile creates a short-lived, single-use browser token. ESR sends that token to its server, which validates it with Cloudflare Siteverify. The secret stays server-side. ESR also checks the returned hostname and the esr_bypass action.

For the deployed ESR hostname, Cloudflare's widget must authorize esr-jwr8.onrender.com, and Render's TURNSTILE_EXPECTED_HOSTNAME must be exactly the hostname Cloudflare returns. Client errors such as 110200 indicate an unauthorized hostname; 200500 indicates a failed iframe load. See [Cloudflare hostname management](https://developers.cloudflare.com/turnstile/additional-configuration/hostname-management/), [client-side error codes](https://developers.cloudflare.com/turnstile/troubleshooting/client-side-errors/error-codes/), [error callbacks](https://developers.cloudflare.com/turnstile/troubleshooting/client-side-errors/), and [server-side validation](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/).

The public site should show the error code and a safe recovery hint. Never log the token or secret. Server-side rejection should report only a small, sanitized set of Cloudflare error codes.
