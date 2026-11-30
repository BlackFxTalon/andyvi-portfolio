# Contact Request Protection

## Purpose

Protect the portfolio contact form from automated submissions without losing a genuine visitor's draft.

## ADDED Requirements

### Requirement: Lightweight field feedback
The form MUST validate trimmed name, topic, reply contact for the selected method, and message against the existing delivery limits. Invalid input MUST show inline feedback and focus the first invalid field without sending a request.

#### Scenario: Contact does not match the selected method
- **WHEN** a visitor enters a Telegram URL instead of a username and submits
- **THEN** the contact field shows an actionable error and no delivery request is made.

#### Scenario: Contact dropdown styling
- **WHEN** the visitor uses the Topic or Reply method dropdown on desktop or mobile
- **THEN** it uses the same control and picker styling as the Category and Sort dropdowns on the Projects page, with the native picker as a fallback.

### Requirement: Verified contact requests only
The form MUST require Yandex SmartCaptcha and the webhook MUST verify the one-time token server-side before either transport runs. Missing, expired, reused or rejected tokens MUST NOT trigger delivery. An unavailable or malformed verification response MUST NOT trigger delivery.

#### Scenario: Direct webhook request without a token
- **WHEN** a request has valid form fields but no usable captcha token
- **THEN** the webhook rejects it without calling either transport.

#### Scenario: Verification outage
- **WHEN** captcha verification is unavailable
- **THEN** neither transport runs and the form retains the draft and offers the direct contact links.

### Requirement: Safe retry and fallback
The form MUST require a fresh captcha token after every attempted delivery request and preserve text unless delivery is confirmed. Direct links MUST remain available without JavaScript, without required public configuration, and during errors.

#### Scenario: Token is rejected by the verifier
- **WHEN** the webhook rejects the submitted token
- **THEN** the form retains the draft, prompts for a fresh check and does not retry automatically.
