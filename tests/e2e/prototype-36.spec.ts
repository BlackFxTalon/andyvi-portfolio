import { expect, test } from "@playwright/test";

test.use({ contextOptions: { reducedMotion: "reduce" } });

test("home opens windows and switches project links", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("h1")).toContainText("Интернет-магазины");
  await page.locator('[data-select="1"]').click();
  await expect(page.locator("#case-link")).toHaveAttribute("href", "/works/enterplan");
  await page.locator('[data-open="terminal"]').click();
  await expect(page.locator("#terminal")).toBeVisible();
});

test("catalog search filters projects and case route works", async ({ page }) => {
  await page.goto("/works");
  await page.locator('input[type="search"]').fill("EnterPlan");
  await expect(page.locator(".project-card:visible")).toHaveCount(1);
  await page.locator(".project-card:visible .project-card-link").click();
  await expect(page).toHaveURL(/\/works\/enterplan\/?$/);
  await expect(page.locator("h1")).toContainText("EnterPlan");
});

test("about header links to prices", async ({ page }) => {
  await page.goto("/about");
  const prices = page.locator(".menubar nav").getByRole("link", { name: "Цены" });
  await expect(prices).toBeVisible();
  await expect(prices).toHaveAttribute("href", "/prices");
  await prices.click();
  await expect(page).toHaveURL(/\/prices\/?$/);
});

test("mobile layout fits viewport and contact form states its limitation", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.goto("/contacts");
  await expect(page.locator("#privacy-note")).toContainText("Форма пока не отправляет сообщения");
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
