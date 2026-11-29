import { expect, test } from "@playwright/test";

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

test("all portfolio routes render the expected heading, navigation and canonical URL", async ({ page }) => {
  for (const [route, heading] of routes) {
    const response = await page.goto(route);
    expect(response?.status(), route).toBe(200);
    await expect(page.locator("h1"), route).toContainText(heading);
    await expect(page.locator('.menubar nav a[href="/prices"]'), route).toBeVisible();
    await expect(page.locator('link[rel="canonical"]'), route).toHaveAttribute("href", `https://andyvi.ru${route}`);
  }
});

test("about terminal changes section and case gallery initializes", async ({ page }) => {
  await page.goto("/about");
  await page.locator('[data-cmd="skills"]').click();
  await expect(page.locator('#skills')).toBeVisible();
  await page.goto("/works/enterplan");
  await expect(page.locator('[data-case-gallery]')).toBeVisible();
  const gallery = page.locator('[data-case-gallery]');
  await expect(gallery.locator('.case-gallery-enhanced')).toBeVisible();
  await gallery.locator('[data-gallery-select]').nth(1).click();
  await expect(gallery.locator('.case-gallery-count')).toContainText('2 /');
  await gallery.locator('.case-gallery-enhanced .case-original').click();
  await expect(page.getByRole('dialog', { name: 'Экраны проекта' })).toBeVisible();
});
