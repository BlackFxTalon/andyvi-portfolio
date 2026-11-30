# Contact Request Delivery

## Purpose

Let clients and recruiters contact the portfolio owner through the site without losing a draft when delivery fails.

## ADDED Requirements

### Requirement: Contact form and direct links
The contact page MUST offer a form with name, topic (Project, Vacancy, Other), one reply contact (email or Telegram handle), and message. It MUST explain before submission that full copies go to email and Telegram. Without JavaScript it MUST show the direct email, Telegram, and MAX links instead of an unusable form.

#### Scenario: Visitor disables JavaScript
- **WHEN** the contact page is loaded with JavaScript disabled
- **THEN** all three direct links are usable and no form submission control is offered.

#### Scenario: Invalid input
- **WHEN** a submission is missing a required field or has an invalid reply contact
- **THEN** the form shows a useful field error, retains the draft, and sends no notification.

### Requirement: Full copies and delivery result
The service MUST attempt to send each valid submission to the configured email and approved private Telegram group. Each copy MUST include the same reference ID, name, topic, reply contact, and full message. The form MUST show success only when at least one enabled channel reports acceptance. Automated MAX delivery is out of scope.

#### Scenario: One channel is unavailable
- **WHEN** either enabled channel accepts the full message and the other fails
- **THEN** the visitor sees success and is not asked to retry.

#### Scenario: Both channels reject the request
- **WHEN** neither channel accepts a submission and both outcomes are known failures
- **THEN** the form shows a sending error and preserves the draft and direct contact options.

#### Scenario: Acceptance cannot be confirmed
- **WHEN** no acceptance is confirmed and a network or provider timeout leaves the result unknown
- **THEN** the form says that sending could not be confirmed, keeps the draft and direct links, and does not retry automatically.

### Requirement: Request safeguards
The service MUST validate input and enforce size and rate limits server-side; destinations MUST be fixed by server configuration. It MUST NOT publish credentials, record message content or reply contacts in application logs, or create a database of submissions.

#### Scenario: Abusive submission
- **WHEN** a request exceeds a size or rate limit or attempts to override the destinations
- **THEN** the service rejects it without sending a message.
