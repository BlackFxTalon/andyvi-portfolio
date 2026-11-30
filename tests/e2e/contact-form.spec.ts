import type { Page, Route } from "@playwright/test";
import { expect, portfolioPath, test } from "./support/portfolio";

const endpoint = "https://contact-endpoint.test/webhook/portfolio-contact-v1";
const submit = (page: Page) => page.getByRole("button", { name: "Отправить сообщение" });
const status = (page: Page) => page.locator("#form-status");
const text = "Хочу обсудить frontend-разработку.";

async function visit(page: Page, baseURL: string | undefined, configured = true) {
  const path = portfolioPath(baseURL, "/contacts");
  await page.route(url => url.pathname.replace(/\/$/, "") === path, async route => {
    const response = await route.fetch();
    const html = await response.text();
    const endpointAttribute = /\bdata-contact-endpoint(?:="[^"]*")?(?=\s|>)/;
    expect(html).toMatch(endpointAttribute);
    await route.fulfill({ response, body: html.replace(endpointAttribute, `data-contact-endpoint="${configured ? endpoint : ""}"`) });
  });
  await page.goto(path);
}

async function fill(page: Page, reply = "email") {
  await page.getByLabel("Имя", { exact: true }).fill("Иван");
  await page.getByLabel("Тема", { exact: true }).selectOption("vacancy");
  await page.getByLabel("Как вам ответить?").selectOption(reply);
  await page.getByLabel(reply === "email" ? "Ваш email" : "Ваш Telegram").fill(reply === "email" ? "ivan@example.test" : "@ivan_dev");
  await page.getByLabel("Сообщение", { exact: true }).fill(text);
}

async function mock(page: Page, handler: (route: Route) => Promise<void>) {
  await page.route(endpoint, async route => {
    if (route.request().method() === "OPTIONS") {
      await route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-methods": "POST", "access-control-allow-headers": "content-type" } });
    } else await handler(route);
  });
}

const respond = (route: Route, status: number, json: unknown) => route.fulfill({ status, json, headers: { "access-control-allow-origin": "*" } });

test("unconfigured build keeps the form off and shows direct contacts", async ({ page, baseURL }) => {
  await visit(page, baseURL, false);
  await expect(submit(page)).toHaveCount(0);
  await expect(page.locator("#channels a.channel")).toHaveCount(3);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("does not offer a submit button even with a configured endpoint", async ({ page, baseURL }) => {
    await visit(page, baseURL);
    await expect(submit(page)).toHaveCount(0);
    for (const label of [/Email/, /Telegram/, /MAX/]) {
      await expect(page.locator("#channels").getByRole("link", { name: label })).toBeVisible();
    }
  });
});

test("validates the selected reply method without a network request", async ({ page, baseURL }) => {
  let requests = 0;
  await mock(page, async route => { requests++; await respond(route, 400, {}); });
  await visit(page, baseURL);
  await submit(page).click();
  await expect(page.getByLabel("Имя", { exact: true })).toBeFocused();
  await fill(page, "telegram");
  await page.getByLabel("Ваш Telegram").fill("https://t.me/ivan_dev");
  await submit(page).click();
  await expect(page.getByLabel("Ваш Telegram")).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByLabel("Сообщение", { exact: true })).toHaveValue(text);
  expect(requests).toBe(0);
});

test("submits the selected contact once, blocks double submit and clears only on acceptance", async ({ page, baseURL }) => {
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  let requests = 0;
  await mock(page, async route => {
    requests++;
    expect(route.request().method()).toBe("POST");
    expect(route.request().postDataJSON()).toEqual({ name: "Иван", topic: "vacancy", replyMethod: "telegram", replyContact: "@ivan_dev", message: text });
    await gate;
    await respond(route, 200, { status: "accepted", reference: "PORT-42" });
  });
  await visit(page, baseURL);
  await fill(page, "telegram");
  try {
    await submit(page).click();
    await expect(status(page)).toContainText("Отправляем");
    await expect(submit(page)).toBeDisabled();
    await page.locator("#contact-form").evaluate((node: HTMLFormElement) => node.requestSubmit());
  } finally {
    release();
  }
  await expect(status(page)).toContainText("Сообщение отправлено. Номер обращения: PORT-42.");
  await expect(page.getByLabel("Сообщение", { exact: true })).toHaveValue("");
  await expect(submit(page)).toBeEnabled();
  expect(requests).toBe(1);
});

for (const scenario of [
  { name: "both channels reject", code: 503, json: { status: "rejected" }, copy: "Не удалось отправить" },
  { name: "unknown transport outcome", code: 504, json: { status: "unknown" }, copy: "Не удалось подтвердить" },
  { name: "generic n8n HTTP 200", code: 200, json: { message: "Workflow was started" }, copy: "Не удалось подтвердить" },
  { name: "rate limit", code: 429, json: {}, copy: "Слишком много попыток" },
  { name: "network failure", code: 0, json: {}, copy: "Не удалось подтвердить" },
]) {
  test(`${scenario.name} keeps the draft and does not auto-retry`, async ({ page, baseURL }) => {
    let requests = 0;
    await mock(page, async route => {
      requests++;
      if (scenario.code) await respond(route, scenario.code, scenario.json);
      else await route.abort();
    });
    await visit(page, baseURL);
    await fill(page);
    await submit(page).click();
    await expect(status(page)).toContainText(scenario.copy);
    await expect(page.getByLabel("Сообщение", { exact: true })).toHaveValue(text);
    await expect(page.getByLabel("Ваш email")).toHaveValue("ivan@example.test");
    await expect(page.locator("#channels").getByRole("link", { name: /Telegram/ })).toBeVisible();
    await expect(submit(page)).toBeEnabled();
    expect(requests).toBe(1);
  });
}
