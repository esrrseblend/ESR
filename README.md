# ESR

ESR follows public HTTP and HTTPS redirects and shows the final destination.

## Run ESR

1. Install Node.js 18 or newer.
2. Install dependencies with npm install.
3. Copy .env.example to .env.
4. Set the Cloudflare Turnstile site key, secret key, and the exact public hostname in .env.
5. Start the server with npm start.

The server requires all three Turnstile settings when NODE_ENV=production. Keep .env private; it is ignored by Git. Never put the Turnstile secret in frontend code.

## Use ESR

Open the ESR site and paste a link, or install the userscript from Install userscript. On a supported page, choose Bypass with ESR. The userscript opens ESR with the page address in the url parameter. ESR fills the form, starts Turnstile verification, and processes the link after verification succeeds. Review the destination and choose Open destination if you want to visit it.

The userscript currently targets https://esr-jwr8.onrender.com/. Change that URL in public/esr.user.js if the deployed ESR site uses another hostname.

## Request flow

The browser sends POST /api/bypass with the URL and a short-lived Turnstile response token. The server verifies the token with Cloudflare, checks the URL, resolves each host to public IP addresses, and follows a bounded number of redirects. It returns the destination, final HTTP status, and redirect count.

Turnstile is bot protection, not a user account system. ESR does not collect or store user passwords or login tokens.

## Configuration

- NODE_ENV: development, test, or production.
- PORT: HTTP port; defaults to 3000.
- APP_NAME, APP_VERSION: display metadata.
- TURNSTILE_SITE_KEY: public key used by the browser widget.
- TURNSTILE_SECRET_KEY: server-only Cloudflare secret.
- TURNSTILE_EXPECTED_HOSTNAME: hostname returned by Cloudflare that ESR accepts.

The expected hostname must match the hostname configured for the Turnstile widget and used to open ESR.
## Run with Docker

Build and run the server from the project folder:

    docker build -t esr .
    docker run --rm --name esr --env-file .env -p 3000:3000 esr

The image installs production dependencies only. The Docker build excludes .env, so Turnstile secrets are provided at runtime and are not baked into the image. The container exposes /api/health as its health check.

For a public install, deploy this server to a host with HTTPS, set the Turnstile keys in the host's secret settings, and set TURNSTILE_EXPECTED_HOSTNAME to the exact hostname. Then update the destination in public/esr.user.js to that deployed hostname.

## Provider support

ESR currently supports standard HTTP redirects and simple, static HTML/JavaScript redirects. It does not execute provider pages or claim support for a provider unless an adapter is active. See [provider research and integration requirements](docs/provider-support-research.md) for documented API boundaries and next steps.

The mobile page uses Cloudflare Turnstile. It validates every token server-side with Cloudflare Siteverify, checks the exact hostname and action, and shows diagnostic error codes without exposing secrets. The site owner's Turnstile widget must allow esr-jwr8.onrender.com.
