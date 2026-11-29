import { expect, test as base, type Page } from "@playwright/test";

export const canonicalOrigin = process.env.PORTFOLIO_TARGET === "pages"
  ? "https://blackfxtalon.github.io"
  : "https://andyvi.ru";

export function portfolioPath(baseURL: string | undefined, route = "/"): string {
  if (!baseURL) throw new Error("Playwright baseURL is required");
  return new URL(route.slice(1), baseURL).pathname;
}

export async function expectPortfolioURL(page: Page, baseURL: string | undefined, route: string) {
  const expected = new URL(portfolioPath(baseURL, route), baseURL);
  await expect(page).toHaveURL((url) => (
    url.origin === expected.origin && url.pathname.replace(/\/$/, "") === expected.pathname.replace(/\/$/, "")
  ));
}

export const test = base.extend<{ assetCheck: void }>({
  assetCheck: [async ({ page, baseURL }, use) => {
    if (!baseURL) throw new Error("Playwright baseURL is required");
    const served = new URL(baseURL);
    const failures = new Set<string>();
    function check(url: URL, problem?: string) {
      if (url.origin === canonicalOrigin) {
        failures.add(`Asset bypassed local artifact: ${url.href}`);
      } else if (url.origin === served.origin) {
        if (!url.pathname.startsWith(served.pathname)) failures.add(`Asset escaped base: ${url.href}`);
        if (problem) failures.add(`${problem}: ${url.href}`);
      }
    }
    page.on("response", (response) => {
      if (response.request().resourceType() === "document") return;
      check(new URL(response.url()), response.status() >= 400 ? `HTTP ${response.status()}` : undefined);
    });
    page.on("requestfailed", (request) => {
      if (request.resourceType() === "document") return;
      const error = request.failure()?.errorText;
      // Navigation may cancel an in-flight load. Still check that its URL used the base.
      check(new URL(request.url()), error === "net::ERR_ABORTED" ? undefined : error ?? "Request failed");
    });
    await use();
    expect([...failures], "first-party asset failures").toEqual([]);
  }, { auto: true }],
});

export { expect };
