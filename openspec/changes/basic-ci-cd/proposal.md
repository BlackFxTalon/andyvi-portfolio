# Proposal

## Why

The current GitHub Actions workflow runs `npm run validate` but does not exercise the assembled site in a browser or publish a verified release. The Astro migration needs a repeatable path from pull request checks to deployment, without publishing unchecked code.

## What Changes

- Extend the existing GitHub Actions workflow to run a clean install, the project validation gate, and Chromium smoke tests against the built site on PRs targeting `main` and pushes to `main`.
- Publish a traceable build from `main` only after its checks pass. Keep pull request checks independent of deployment credentials.
- Verify the public site after deployment and document how to restore the previous known-good release.
- Use GitHub Pages with GitHub Actions as the publishing source. Publish at the repository's default Pages URL, without moving `andyvi.ru` or changing DNS. Build for the `/andyvi-portfolio/` prefix and do not require a Node.js server.

## Capabilities

### New Capabilities

- `portfolio-delivery`: pull request validation, gated release, post-deploy smoke checks, and recovery.

### Modified Capabilities

None.

## Impact

GitHub Actions, Playwright configuration, release documentation, and eventually the chosen hosting target. No portfolio feature, SMTP integration, or domain change is in scope.
