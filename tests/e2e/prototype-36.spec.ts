import { expect, expectPortfolioURL, portfolioPath, test } from "./support/portfolio";

test.use({ contextOptions: { reducedMotion: "reduce" } });

test("home opens windows and switches project links", async ({ page, baseURL }) => {
  await page.goto(portfolioPath(baseURL));
  await expect(page.locator("h1")).toContainText("Интернет-магазины");
  await page.locator('[data-select="1"]').click();
  await expect(page.locator("#case-link")).toHaveAttribute("href", portfolioPath(baseURL, "/works/enterplan"));
  await page.locator('[data-open="terminal"]').click();
  await expect(page.locator("#terminal")).toBeVisible();
});

test("catalog search filters projects and case route works", async ({ page, baseURL }) => {
  await page.goto(portfolioPath(baseURL, "/works"));
  await page.locator('input[type="search"]').fill("EnterPlan");
  await expect(page.locator(".project-card:visible")).toHaveCount(1);
  await page.locator(".project-card:visible .project-card-link").click();
  await expectPortfolioURL(page, baseURL, "/works/enterplan");
  await expect(page.locator("h1")).toContainText("EnterPlan");
});

test("about header links to prices", async ({ page, baseURL }) => {
  await page.goto(portfolioPath(baseURL, "/about"));
  const prices = page.locator(".menubar nav").getByRole("link", { name: "Цены" });
  await expect(prices).toBeVisible();
  await expect(prices).toHaveAttribute("href", portfolioPath(baseURL, "/prices"));
  await prices.click();
  await expectPortfolioURL(page, baseURL, "/prices");
});

test("mobile layout fits viewport and contact form states its limitation", async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(portfolioPath(baseURL));
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.goto(portfolioPath(baseURL, "/contacts"));
  await expect(page.locator("#privacy-note")).toContainText("Форма пока не отправляет сообщения");
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
