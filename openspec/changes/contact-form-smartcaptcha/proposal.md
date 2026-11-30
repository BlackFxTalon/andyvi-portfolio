## Why

The static contact form needs bot protection before public rollout. Keep its existing lightweight field validation and delivery contract, with actionable feedback when the verification fails.

## What Changes

- Validate required fields and the selected reply method before any submission; preserve the draft on errors.
- Show a visible Yandex SmartCaptcha on the contact form and verify its one-time token in n8n before either transport runs.
- **BREAKING** for direct webhook callers: every valid submission now requires `captchaToken`. Do not enable the public form until both halves are configured.
- Keep direct contact links available. Do not change recipients or the delivery success contract.

## Capabilities

### New Capabilities

- `contact-request-protection`: field feedback, human verification, and safe retry for the existing `contact-form-delivery` change.

### Modified Capabilities

None (the delivery spec is still an unarchived change).

## Impact

Astro contact form, GitHub Pages build variables, n8n workflow and credentials, integration and browser tests.
