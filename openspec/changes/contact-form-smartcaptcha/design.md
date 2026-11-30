## Context

`contact-form-delivery` already supplies field rules, delivery outcomes and a FirstVDS n8n webhook. The public rollout was pending. GitHub Pages stays static.

## Goals / Non-Goals

Validate before sending and add a fail-closed server verification gate. Do not change recipients, hosting, rate limits or the meaning of transport results.

## Decisions

- Use the visible checkbox with explicit widget rendering only on the configured form. It makes the required action clear and avoids invisible-challenge orchestration. Load only the public site key on Pages; keep the server key in n8n Custom Auth.
- Reuse the plain JS field rules and n8n validation: form usability is separate from the webhook trust boundary. On a valid payload call Yandex via a bounded form-encoded POST, without sending contact fields. Accept only HTTP 200 with `status: ok` and a non-empty host; fail closed rather than delivering requests during outages. Do not add a browser-only or development bypass. Omit the optional IP rather than trusting arbitrary forwarding headers.
- Reset the widget after every attempted webhook request because a response can be lost after token consumption. Keep the draft on all unconfirmed outcomes.

## Risks / Trade-offs

Third-party script or API outage → contact links remain usable and no unverified submission reaches either transport. Extra provider latency → verification is capped at 3 seconds inside the existing end-to-end budgets.

## Migration Plan

Test the updated inactive export with controlled credentials and transports before publishing it on the same path. Publish the verified workflow before setting the two public Pages variables and enabling the form. If rollout fails, disable the form or webhook; do not restore an unprotected endpoint as the default rollback.
