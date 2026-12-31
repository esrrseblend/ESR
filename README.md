# ESR

ESR checks public HTTP and HTTPS links, follows their public redirect chain, and shows the final address before you choose to open it.

## What ships in the free release

- A responsive web resolver with Cloudflare Turnstile verification.
- A browser userscript that sends the current page URL to ESR.
- A public JSON API at `POST /api/v1/resolve`, limited to 10 requests per minute per IP.
- URL validation, private-network blocking, bounded redirects, and request time limits.

The first release has no paid tier, account system, or API keys. Premium features can be designed after the free release is stable.

## Run locally

Requirements: Node.js 22 or newer.

1. Install dependencies with `npm ci`.
2. Copy `.env.example` to `.env`.
3. Add a Turnstile site key and secret key for the local hostname. Keep the secret only in `.env` or your host's secret settings.
4. Run `npm start` and open `http://localhost:3000`.

`npm test` runs the test suite.

## Environment settings

| Name | Purpose |
| --- | --- |
| `NODE_ENV` | `development`, `test`, or `production` |
| `PORT` | Web server port; defaults to `3000` |
| `APP_NAME` | Display and health-check name |
| `APP_VERSION` | Release label returned by the health endpoint |
| `TURNSTILE_SITE_KEY` | Public site key used by the browser |
| `TURNSTILE_SECRET_KEY` | Server-only secret used for Siteverify |
| `TURNSTILE_EXPECTED_HOSTNAME` | Exact hostname ESR accepts from Cloudflare |

Production requires all three Turnstile settings. Set the expected hostname to the exact deployed hostname and add that same hostname to the widget's allowed hostnames. Never put the secret in frontend files or userscripts.

## API

See [`public/docs/api/index.html`](public/docs/api/index.html) in the repository or open `/docs/api` on the deployed site. The OpenAPI definition is [`docs/openapi.yaml`](docs/openapi.yaml).

Example:

```sh
curl -X POST https://esr-jwr8.onrender.com/api/v1/resolve \
  -H 'Content-Type: application/json' \
  -d '{"url":"https://short.example/abc"}'
```

The developer API is public and rate-limited. It applies the same URL and network safety checks as the website. It does not require a browser Turnstile token.

## Userscript

Open `/esr.user.js` on the deployed site from a userscript manager such as Tampermonkey or Violentmonkey. Confirm the install prompt. On other pages, choose **Check with ESR** to open the resolver with that page's address filled in.

## Deployment

The included `Dockerfile` builds a production image. Configure the three Turnstile settings in the hosting provider's secret environment settings, set `NODE_ENV=production`, and set the expected hostname for the deployed service. The container health check uses `/api/health`.

## Resolution limits

ESR follows HTTP redirects and simple HTML meta or JavaScript location redirects. It does not sign in to sites, complete interactive challenges, or access private network addresses. If a link needs an interactive provider step, ESR reports that it could not resolve it.

