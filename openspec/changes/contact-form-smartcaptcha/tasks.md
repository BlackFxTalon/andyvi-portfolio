## 1. Implementation

- [x] 1.1 Wire the visible widget and public key into the static contact form. Browser-test field errors, missing or expired tokens, network failure and fresh-token retry without draft loss.
- [x] 1.2 Add the n8n verification gate before both transports. Test rejection and verifier outages with fake responses, check graph routing, and regenerate the inactive export.
- [x] 1.3 Document the key setup, safe rollout and rollback; run OpenSpec validation, repository validation and browser checks.

## 2. Controlled release

- [x] 2.1 Run the isolated n8n smoke with fake SmartCaptcha and transports.
- [ ] 2.2 Configure Yandex and FirstVDS n8n credentials, verify the deployed webhook in a controlled test, then enable Pages and confirm one real captcha-protected submission end to end. Do not deploy as part of local implementation.
