import { canonicalOrigin, expect, expectPortfolioURL, portfolioPath, test } from "./support/portfolio";

const routes = [
  ["/", "Интернет-магазины"], ["/works", "Проекты"], ["/about", "Обо мне"],
  ["/contacts", "Контакты"], ["/prices", "Цены"],
  ["/works/ai-avito-admin", "AI Avito Admin"], ["/works/domerok", "Домерок"],
  ["/works/dune-react", "Dune"], ["/works/emperors-wrath-crash", "Emperor"],
  ["/works/enterplan", "EnterPlan"], ["/works/fitness", "МУФИ"],
  ["/works/fl-telegram", "FL.ru"], ["/works/gigabacklog-agent", "GigaBacklog"],
  ["/works/interno", "Интерно"], ["/works/kashtanka", "Каштанка"],
  ["/works/teplobaza", "Теплобаза"], ["/works/vezemkolesa", "Везём Колёса"],
  ["/works/waha-slot-game", "Waha"],
] as const;

for (const [route, heading] of routes) {
  test(`${route} renders, stays under the base and loads its assets`, async ({ page, baseURL }) => {
    const path = portfolioPath(baseURL, route);
    const prefix = portfolioPath(baseURL);
    const response = await page.goto(path);
    expect(response?.status()).toBe(200);
    await expectPortfolioURL(page, baseURL, route);
    await expect(page.locator("h1")).toContainText(heading);
    const prices = page.locator(".menubar nav").getByRole("link", { name: "Цены" });
    await expect(prices).toBeVisible();
    await expect(prices).toHaveAttribute("href", portfolioPath(baseURL, "/prices"));
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `${canonicalOrigin}${path}`);

    const escapedLinks = await page.locator("a[href]").evaluateAll((links: HTMLAnchorElement[], base) => (
      links.filter((link) => link.origin === location.origin && !link.pathname.startsWith(base))
        .map((link) => link.getAttribute("href"))
    ), prefix);
    expect(escapedLinks, "same-origin links outside the configured base").toEqual([]);

    // Trigger below-the-fold images too, and wait for their responses before checking the route.
    const brokenImages = await page.evaluate(async () => {
      const images = Array.from(document.images).filter((image) => (
        image.getAttribute("src") && new URL(image.src).origin === location.origin
      ));
      const results = await Promise.all(images.map(async (image) => {
        image.loading = "eager";
        return image.decode().then(() => null, () => image.currentSrc || image.src);
      }));
      await document.fonts.ready;
      return results.filter(Boolean);
    });
    expect(brokenImages, "first-party images that did not decode").toEqual([]);
  });
}

for (const [legacy, destination, heading] of [
  ["/process", "/about", "Обо мне"],
  ["/works/autoapp", "/works/vezemkolesa", "Везём Колёса"],
] as const) {
  test(`${legacy} redirects to ${destination} under the configured base`, async ({ page, request, baseURL }) => {
    const path = portfolioPath(baseURL, legacy);
    // Pages serves a redirect document; it cannot run Astro's server-side redirects.
    expect((await request.get(path)).status()).toBe(200);
    await page.goto(path);
    await expectPortfolioURL(page, baseURL, destination);
    await expect(page.locator("h1")).toContainText(heading);
  });
}

test("unknown nested path returns the branded 404 and a working recovery link", async ({ page, baseURL }) => {
  const route = "/works/does-not-exist";
  const response = await page.goto(portfolioPath(baseURL, route));
  expect(response?.status()).toBe(404);
  await expectPortfolioURL(page, baseURL, route);
  await expect(page).toHaveTitle(/AndyVi/);
  await expect(page.locator("h1")).toHaveText("Страница не найдена");
  const recovery = page.getByRole("navigation", { name: "Навигация со страницы 404" })
    .getByRole("link", { name: "Проекты" });
  await expect(recovery).toHaveAttribute("href", portfolioPath(baseURL));
  await recovery.click();
  await expectPortfolioURL(page, baseURL, "/");
  await expect(page.locator("h1")).toContainText("Интернет-магазины");
});

test("sitemap lists exactly the canonical portfolio routes", async ({ page, request, baseURL }) => {
  const response = await request.get(portfolioPath(baseURL, "/sitemap.xml"));
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("xml");
  const entries = await page.evaluate((xml) => {
    const sitemap = new DOMParser().parseFromString(xml, "application/xml");
    return Array.from(sitemap.getElementsByTagName("loc"), (element) => element.textContent);
  }, await response.text());
  expect(entries.sort()).toEqual(routes.map(([route]) => `${canonicalOrigin}${portfolioPath(baseURL, route)}`).sort());
});

test("favicon loads from the artifact and Pages does not serve an unprefixed alias", async ({ page, request, baseURL }) => {
  await page.goto(portfolioPath(baseURL));
  const favicon = portfolioPath(baseURL, "/prototype-36/assets/36-favicon.svg");
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute("href", favicon);
  const response = await request.get(favicon);
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("image/svg+xml");
  if (portfolioPath(baseURL) !== "/") {
    expect((await request.get("/works")).status()).toBe(404);
    expect((await request.get("/prototype-36/assets/36-favicon.svg")).status()).toBe(404);
  }
});

test("about terminal changes section and case gallery initializes", async ({ page, baseURL }) => {
  await page.goto(portfolioPath(baseURL, "/about"));
  await page.locator('[data-cmd="skills"]').click();
  await expect(page.locator('#skills')).toBeVisible();
  await page.goto(portfolioPath(baseURL, "/works/enterplan"));
  await expect(page.locator('[data-case-gallery]')).toBeVisible();
  const gallery = page.locator('[data-case-gallery]');
  await expect(gallery.locator('.case-gallery-enhanced')).toBeVisible();
  await gallery.locator('[data-gallery-select]').nth(1).click();
  await expect(gallery.locator('.case-gallery-count')).toContainText('2 /');
  await gallery.locator('.case-gallery-enhanced .case-original').click();
  await expect(page.getByRole('dialog', { name: 'Экраны проекта' })).toBeVisible();
});
