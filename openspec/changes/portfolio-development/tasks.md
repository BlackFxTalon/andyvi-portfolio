# Tasks

## P0 - Accessibility and contacts

- [x] 1. Repair layouts at the specified widths and 200% zoom.
- [x] 2. Repair and verify all five mobile approach cards.
- [x] 3. Update contacts, experience, metrics, and contact form copy.
- [ ] 4. Verify validation, error data retention, and delivery in an agreed test environment.

## P1 - Positioning and cases

- [x] 5. Redesign the home page, move the portrait to About, and agree on visual direction.
- [x] 6. Verify typography, contrast, keyboard access, and reduced motion.
- [x] 7. Repair previews, actions, and catalog filters.
- [x] 8. Create three agreed cases after confirming roles and permitted materials.

## P2 - Journey and acceptance

- [x] 9. Reduce repetition, explain the process, and update the 404 page.
- [ ] 10. After publication, agree on analytics and evaluate hypotheses.
- [ ] 11. Run user journeys, project checks, and visual acceptance; record limitations.

## Prototype 36 migration

- The active site now uses Astro pages and components for prototype 36, including the catalog and case routes. `/process` redirects to `/about`.
- The contact form is client-only and does not submit; SMTP delivery and the previous server-side form checks do not apply to this version.
- The migrated site passed `npm run validate` (including 7 unit/SEO tests) and 6 Chromium Playwright tests against a production build. The previous visual baselines and broader browser coverage do not apply to this version.

## Historical verification notes (before prototype 36)

- Previous working tree: `npm run validate` passed with one unused-import hint in `tests/visual/visual-baseline.mjs`; 54 unit tests passed, formatting and the production build passed. Both `npm run test:e2e -- --reporter=line` and `npm run test:e2e:webkit -- --reporter=line` passed 105 tests each. The Playwright web server runs a production build first.
- Responsive tests cover `/`, `/works`, the EnterPlan case, `/about`, `/process`, and `/contacts` at 320, 390, 768, 1024, 1280, 1440, and 1920 px in Chromium and WebKit. The 640 CSS px reflow check approximates 200% browser zoom; actual browser zoom remains unverified because desktop control is unavailable in this session.
- Pixel-based text-contrast checks measure rendered screenshots, including image and gradient backgrounds, at 390 and 1440 px on all five main routes in both engines. Keyboard navigation, visible focus, 44 px mobile controls, and reduced motion are covered. WebKit's default Tab behavior excludes links without full keyboard access; its skip-link activation was verified by explicit focus, while natural Tab order remains covered by Chromium.
- WebKit is a compatibility precheck, not real Safari. At the owner's decision, real desktop/iOS Safari verification is excluded from the current acceptance scope. NVDA, VoiceOver, and physical iOS/Android devices remain unverified without desktop control or devices.
- Lighthouse 13.6.0 ran against the production preview. Accessibility scored 100 on all five main routes. Final home runs scored 99-100 mobile and 100 desktop; mobile LCP was 1.44-1.56 s and desktop LCP 0.45-0.46 s. Final contacts mobile runs scored 99 with LCP 1.96 s and CLS at most 0.043. Initial mobile scores for works, about, and process were 99, 92, and 100 respectively. Reports are under `.supervibe/artifacts/verification/performance/`.
- Performance fixes: the home smoke background now uses an 18 KB WebP instead of a 1.58 MB PNG, the contacts LCP image has `fetchpriority="high"`, and the SVG favicon removes the previous favicon.ico 404.
- A local unthrottled Event Timing sample covering 18 interactions recorded a maximum event duration of 120 ms. This is not field INP. Real-user LCP, INP, and CLS remain unverified until publication and agreed analytics or sufficient CrUX data.
- Current desktop, tablet, and mobile screenshots were reviewed. The 19-card desktop catalog was inspected in full, with representative tablet and mobile sections checked for clipping, overlap and loaded media. The visual runner now scrolls every lazy-loaded image into view before capture. Visual baseline comparison remains blocked with 15 mismatches: redesigned pages have dimension changes and mobile baselines are absent. Human review and baseline approval are still required; do not promote baselines automatically.
- All rendered internal links and fragment targets resolve in Chromium and WebKit; an unknown URL returns the branded page with HTTP 404. The public Telegram link resolved to the confirmed `@Black_Claw14` profile.
- The expanded catalog contains 19 non-test projects. All 15 remaining external project links returned HTTP 200. EnterPlan, Fitness, Теплобаза and Waha Slot Game demo URLs repeatedly timed out and were removed from active actions; available GitHub links remain, and the availability limitations are stated in the project details. Emperor’s Wrath Crash responded successfully on retry.
- SMTP delivery is intentionally last. It remains unverified until a configured test environment is available. Validation, JavaScript and no-JavaScript error retention, and the no-JavaScript action boundary are covered without real email delivery.
- AI Avito Admin, EnterPlan and Интерно have owner-supplied galleries, README-based descriptions and confirmed personal contributions.
- The user approved the smoke and technology-line visual direction. The site has not been published; analytics and post-publication hypothesis evaluation remain open.
- Astro 7.4.11, @astrojs/node 11.1.12, and nodemailer 10.5.0 are installed. `npm audit --omit=dev` reports 0 production vulnerabilities.

