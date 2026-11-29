# Tasks

## 1. Static Pages build

- [x] 1.1 Remove the server-output dependency and add a Pages build target. Verify a root build and a `/andyvi-portfolio/` build both generate a complete static site and do not emit a server bundle.
- [x] 1.2 Make navigation, media, runtime links and SEO URLs base-aware, including the `/process` redirect and the 404 page. Verify with static assertions and Chromium tests against the prefixed build, including direct case navigation and first-party resource responses.

## 2. GitHub Actions

- [x] 2.1 Update the workflow to run `npm ci`, validation/build, then Chromium against the same output on PRs and `main`. Verified by GitHub Actions run [46300664357](https://github.com/BlackFxTalon/andyvi-portfolio/actions/runs/46300664357): 15 unit/smoke tests, 28 Chromium tests, read-only token, upload and deployment skipped.
- [x] 2.2 Add a dependent, serialized Pages deployment for successful `main` builds only. Verify the upload path, job permissions and guards, including that a failed check prevents deployment.
- [x] 2.3 Add public smoke verification with bounded retries and an expected commit marker. Exercise success and failure against a local static server; document Pages setup and revert-based recovery in the README.

## 3. First release

- [ ] 3.1 Once the Astro migration and workflow are approved for `main`, select GitHub Actions as the Pages source and verify the first successful deployment by exact commit and URL, including home, catalog, case, asset and branded 404 checks. Leave this item open until a real release is verified.
