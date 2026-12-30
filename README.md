# ESR

ESR is a personal userscript launcher for an ESR service running on your home network. This repository contains the installation page and userscript only. It does not contain the ESR service, a login flow, or any authentication implementation.

## Install

1. Start the ESR service on your home network at `http://10.0.0.137:3000/`.
2. Open this repository's installation page in Stay.
3. Choose **Install ESR Userscript** and approve the userscript installation.
4. Visit a page you want to send to ESR and choose **Bypass with ESR**.

The service must be reachable at the address hard-coded in `esr.user.js`. Change the `destination` URL in that file if your service uses another address, then reinstall or update the userscript.

## Request flow

The userscript adds a button to pages. Clicking it opens the ESR service in a new tab and passes the current page address in the `url` query parameter:

```
http://10.0.0.137:3000/?url=<encoded-current-page-url>
```

This repository does not define what the service does with that parameter. The service implementation is needed to document or verify the rest of the flow.

## Credentials and security

This repository does not collect, store, or send usernames, passwords, API keys, cookies, sessions, or tokens. It has no authentication checks. Anyone who can reach the service may be able to submit requests unless the service enforces access controls.

The page address is sent to the service in the query string over HTTP. Query strings can be recorded in browser history and server logs, and HTTP does not encrypt traffic. Avoid sending URLs that contain private data. Use this only on a trusted home network. For stronger protection, the service needs HTTPS and server-side authentication; those changes must be made in the service repository.

## Files

- `index.html`: installation page.
- `esr.user.js`: userscript that adds the ESR button.
