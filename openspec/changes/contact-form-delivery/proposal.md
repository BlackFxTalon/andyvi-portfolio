# Proposal

## Why

The published portfolio contact form validates input but cannot send it. Clients and recruiters should be able to submit a message without leaving the site, while the site remains on GitHub Pages.

## What Changes

- Enable real submission through a dedicated webhook workflow on the n8n instance planned for FirstVDS, with no separate API service. Preserve the contact page's layout and public URL.
- Send a complete copy of each submission to the owner's email and an approved private Telegram group. Success requires acceptance by at least one enabled channel; failures in another channel must not force the visitor to resubmit.
- Show direct email, Telegram, and MAX links without JavaScript. Defer automated MAX delivery to a separate change.
- Keep entered data on failure. Explain who receives the submission and where it is sent before collecting it.
- Do not add attachments, a CRM, a database of submissions, or a provider-visible status panel for visitors.

## Capabilities

### New Capabilities

- `contact-request-delivery`: submission UX, delivery contract, and operational safeguards for the contact form. This elaborates the contact requirement in the existing, unarchived `portfolio-development` change without replacing it.

### Modified Capabilities

None.

## Impact

Astro `/contacts`, contact form client script and browser tests, a dedicated n8n workflow on FirstVDS, outbound SMTP and Telegram Bot API, and runbooks for verifying delivery. GitHub Pages stays static; the portfolio URL and its DNS settings are unchanged. A healthy n8n instance on FirstVDS is a release prerequisite; migrating unrelated workflows is out of scope.
