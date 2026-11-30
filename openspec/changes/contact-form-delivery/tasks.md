# Tasks

## 1. n8n workflow and delivery

- [x] 1.1 Build and version a sanitized n8n workflow export with a dedicated webhook and server-side input validation. Verify valid requests and rejection of invalid contacts, topics, sizes, and recipient overrides. Document import, test configuration, and credential names without values.
- [x] 1.2 Add SMTP and Telegram branches with fixed private destinations, full text, common reference ID, and bounded outcomes. Use fake transports to verify both-success, each one-channel-success direction, both-failed, and unknown outcomes; test a maximum-length Unicode message and verify no submission data is persisted in n8n execution history or logs.

## 2. Contact page

- [x] 2.1 Connect the form to the public API URL and replace the demo text with accurate processing and fallback copy. Test field validation, pending state, success, known failure, unknown outcome, draft retention, and direct links with JavaScript disabled in Playwright. Keep PR checks isolated from real recipients and secrets; verify the Pages base-path build.

## 3. Release

Pre-release evidence: on FirstVDS, the loopback webhook returned `200 / accepted` for synthetic request `PORT-3`. The owner confirmed that the full text matched in the mailbox and the closed Telegram group. Internal routes rejected requests without Header Auth. After the test, the contact workflow was unpublished and the public route returned `404`. Public-proxy checks and Pages publication are still pending.

- [ ] 3.1 After the n8n instance on FirstVDS is verified, import and publish the contact workflow from its sanitized export. Restrict the public HTTPS proxy to the production contact webhook route and test preflight, body limits, per-client and aggregate limits, and isolation from editor/test routes. Verify both providers from the deployed workflow and match a designated test copy in both destinations before enabling the form publicly. Document disable/rollback steps without affecting other workflows.
- [ ] 3.2 Publish through the existing Pages pipeline. Verify the public contact route and submit a designated test from it; match the reference ID and complete contents in the inbox and private Telegram destination. Check that disabling the form leaves all three direct links available.
