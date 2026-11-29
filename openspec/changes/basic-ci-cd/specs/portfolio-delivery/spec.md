# Portfolio delivery

## Purpose

Makes portfolio changes verifiable before publication and recoverable after a faulty release.

## ADDED Requirements

### Requirement: Validate changes before publication
The pipeline SHALL install locked dependencies and run project validation and Chromium checks against the static build for pull requests targeting `main` and pushes to `main`.

#### Scenario: Pull request is checked without deploying
- **WHEN** a pull request targets `main`
- **THEN** its checks run and it cannot deploy or access deployment credentials

#### Scenario: A check fails on main
- **WHEN** an install, validation, or browser check fails on `main`
- **THEN** that revision is not published

### Requirement: Publish a checked static artifact
The pipeline SHALL deploy only the static artifact tested in the same successful `main` run to GitHub Pages. The published site SHALL work under `/andyvi-portfolio/` without a server process or production secrets.

#### Scenario: Static site is available below the repository path
- **WHEN** a checked `main` revision is deployed
- **THEN** navigation, direct visits, scripts, styles, images, and canonical URLs resolve under the Pages project URL
- **AND** the branded 404 is shown for unknown routes, `/process` leads to About, and the contact form does not claim to send messages

### Requirement: Report deployment health and support recovery
The deployment workflow SHALL verify the published site and surface smoke check failures. The repository SHALL document a procedure to restore a known-good revision through the same validation and deployment pipeline.

#### Scenario: Public verification is incomplete
- **WHEN** the host reports a deployment but the public smoke checks fail
- **THEN** the workflow reports failure and the affected release is identifiable by its commit

#### Scenario: A faulty release must be rolled back
- **WHEN** the maintainer reverts the faulty change on `main`
- **THEN** the restored contents pass the same gates before deployment and are checked again at the public URL
