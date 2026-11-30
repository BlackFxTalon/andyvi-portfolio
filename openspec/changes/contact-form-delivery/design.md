# Design

## Context

`/contacts` is composed in Astro and uses `36-contacts.js` for local checks only. The published GitHub Pages build is static and uses the `/andyvi-portfolio` base path. The previous same-site Astro Action design requires a server runtime and does not apply to this deployment target.

## Goals / Non-Goals

Enable safe submission without coupling the Pages pipeline to provider credentials. Preserve the contact page's windows and layout. Do not introduce a database, admin UI, delivery queue, automated MAX integration, or domain migration.

## Decisions

- **Hosting:** reuse the self-hosted n8n instance on FirstVDS. Keep a dedicated contact workflow with a sanitized export in this repo; its publication is separate from the Pages pipeline. Expose only its production webhook route for this integration through the HTTPS reverse proxy, without exposing the editor or test webhook on that route. Handle CORS/preflight for the GitHub Pages origin at the proxy; the public endpoint URL is not a secret.
- **Input:** accept a bounded JSON payload, enforce an exact topic set and reply method, validate the matching email or Telegram handle, trim inputs, cap the message at 3,000 characters, and cap name and contact lengths. Test the rendered Telegram payload at the provider's maximum, including emoji and its metadata. Use plain-text messages, avoid link previews where supported, and never use user input for envelope sender or destination. For an email reply contact, set it only as SMTP Reply-To.
- **Delivery:** attempt SMTP and Telegram independently with bounded provider outcomes; one failure must not skip the other branch. Generate a common reference ID. Use an explicit Respond to Webhook response; the client requires a structured acceptance result and reference ID, never a bare HTTP 200. Log only reference ID, channel, and sanitized outcome. No automatic resend after an ambiguous timeout; disabling submit while sending prevents concurrent double clicks but does not promise exactly-once delivery. Do not add a durable delivery queue.
- **Abuse and privacy:** cap request size and apply per-client and aggregate rate limits at the reverse proxy before traffic reaches n8n. Use n8n credentials and disable saving success, error, manual, and progress execution data for this workflow. Ensure completed requests disappear from execution history and temporary engine records are removed by n8n pruning. Do not pin real payloads. Explain email and Telegram processing and review applicable privacy requirements before enabling the form. Do not retain the draft across navigations or include it in analytics.
- **Browser fallback:** keep the three existing plain links independent of JavaScript and API availability. Enable the actual form only once the client can handle submission; keep the draft on errors and clear it only after confirmed acceptance.

## Risks / Trade-offs

- SMTP acceptance is not inbox delivery → verify receipt in the destination mailbox during release checks; check sender authentication and spam placement.
- Telegram may be unreachable from the chosen host → verify API access and real bot delivery from the deployed FirstVDS runtime. Keep the destination private and initialize the bot chat before testing.
- n8n can return a default HTTP 200 when the response node is not reached → test this path; show an unknown outcome rather than clearing the form unless the explicit acceptance response is present.

## Migration Plan

Verify n8n readiness on FirstVDS first; this change does not depend on moving unrelated workflows. Import and test the dedicated workflow before exposing the form; confirm delivery in both real destinations, and exercise partial failures with test transports or in staging. Then deploy the Pages UI and send a designated test from the public route. On rollback, switch the page to direct contacts and disable only the contact webhook; leave other workflows and delivered copies intact.
