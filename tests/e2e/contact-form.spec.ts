import type { Page, Route } from "@playwright/test";
import { expect, portfolioPath, test } from "./support/portfolio";

const endpoint = "https://contact-endpoint.test/webhook/portfolio-contact-v1";
const captchaScript = "https://smartcaptcha.cloud.yandex.ru/captcha.js?render=onload&onload=initContactCaptcha";
const captcha = (page: Page) => page.getByRole("button", { name: "Проверка (тест)" });
const captchaStatus = (page: Page) => page.locator("#captcha-status");
const submit = (page: Page) => page.getByRole("button", { name: "Отправить сообщение" });
const submitOverlay = (page: Page) => page.locator("#contact-send-overlay");
const status = (page: Page) => page.locator("#form-status");
const text = "Хочу обсудить frontend-разработку.";

async function visit(page: Page, baseURL: string | undefined, config = { endpoint: true, key: true, script: true }) {
  await page.route(captchaScript, route => config.script ? route.fulfill({ contentType: "application/javascript", body: `
    const listeners = {};
    let count = 0;
    window.smartCaptcha = {
      render(container, options) {
        if (options.sitekey !== 'fixture-site-key') throw new Error('Missing site key');
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = 'Проверка (тест)';
        button.onclick = () => listeners.success('fixture-token-' + ++count);
        container.append(button);
        return 0;
      },
      subscribe(id, event, callback) { listeners[event] = callback; },
      reset(id) { document.querySelector('#contact-captcha').dataset.reset = String(count); }
    };
    window.expireCaptcha = () => listeners['token-expired']();
    window.initContactCaptcha();
  ` }) : route.abort());
  const path = portfolioPath(baseURL, "/contacts");
  await page.route(url => url.pathname.replace(/\/$/, "") === path, async route => {
    const response = await route.fetch();
    const html = await response.text();
    const endpointAttribute = /\bdata-contact-endpoint(?:="[^"]*")?(?=\s|>)/;
    expect(html).toMatch(endpointAttribute);
    const siteKeyAttribute = /\bdata-captcha-site-key(?:="[^"]*")?(?=\s|>)/;
    expect(html).toMatch(siteKeyAttribute);
    await route.fulfill({ response, body: html
      .replace(endpointAttribute, `data-contact-endpoint="${config.endpoint ? endpoint : ""}"`)
      .replace(siteKeyAttribute, `data-captcha-site-key="${config.key ? "fixture-site-key" : ""}"`) });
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

for (const [key, endpoint] of [[true, false], [false, true]] as const) {
  test(`incomplete config keeps direct contacts (key=${key}, endpoint=${endpoint})`, async ({ page, baseURL }) => {
    await visit(page, baseURL, { key, endpoint, script: false });
    await expect(submit(page)).toHaveCount(0);
    await expect(page.locator("#channels a.channel")).toHaveCount(3);
    await expect(page.locator(`script[src="${captchaScript}"]`)).toHaveCount(0);
  });
}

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

test("contact form aligns controls and spaces the captcha on desktop, tablet and mobile", async ({ page, baseURL }) => {
  for (const width of [1440, 820, 390]) {
    await page.setViewportSize({ width, height: 900 });
    const styles = () => page.getByRole("combobox").evaluateAll(elements => elements.map(element => {
      const select = getComputedStyle(element);
      return [select.appearance, select.minHeight, select.fontSize, select.paddingInlineStart,
        select.backgroundImage, select.borderLeftWidth, select.borderLeftColor, select.colorScheme];
    }));
    await page.goto(portfolioPath(baseURL, "/works"));
    await expect(page.getByRole("combobox")).toHaveCount(2);
    const catalogStyles = await styles();
    expect(catalogStyles[0]?.[4]).toContain("linear-gradient");
    await visit(page, baseURL);
    await expect(page.getByRole("combobox")).toHaveCount(2);
    expect(await styles()).toEqual(catalogStyles);
    await expect(captcha(page)).toBeVisible();
    const heights = await page.locator("#contact-form .form-grid :is(input, select)")
      .evaluateAll(controls => controls.map(control => control.getBoundingClientRect().height));
    expect.soft(heights, `control heights at ${width}px`).toEqual([48, 48, 48, 48]);
    const gaps = await page.locator("#contact-captcha").evaluate(widget => {
      const box = widget.getBoundingClientRect();
      const hint = widget.previousElementSibling!.getBoundingClientRect();
      const submit = widget.parentElement!.querySelector('[type="submit"]')!.getBoundingClientRect();
      return [box.top - hint.bottom, submit.top - box.bottom];
    });
    expect.soft(gaps, `captcha spacing at ${width}px`).toEqual([12, 16]);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    if (await page.evaluate(() => CSS.supports("appearance: base-select") && CSS.supports("selector(::picker(select))"))) {
      const topic = page.getByRole("combobox", { name: "Тема", exact: true });
      await topic.click();
      await expect(page.locator("#f-topic:open")).toBeVisible();
      await topic.getByRole("option", { name: "Вакансия" }).click();
      await expect(topic).toHaveValue("vacancy");
    }
  }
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
  await page.setViewportSize({ width: 390, height: 844 });
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  let requests = 0;
  await mock(page, async route => {
    requests++;
    expect(route.request().method()).toBe("POST");
    expect(route.request().postDataJSON()).toEqual({ name: "Иван", topic: "vacancy", replyMethod: "telegram", replyContact: "@ivan_dev", message: text, captchaToken: "fixture-token-1" });
    await gate;
    await respond(route, 200, { status: "accepted", reference: "PORT-42" });
  });
  await visit(page, baseURL);
  await fill(page, "telegram");
  await captcha(page).click();
  await expect(submitOverlay(page)).toBeHidden();
  try {
    await submit(page).click();
    await expect(page.getByRole("dialog", { name: "Отправляем сообщение" })).toBeVisible();
    expect(await submitOverlay(page).boundingBox()).toEqual({ x: 0, y: 0, width: 390, height: 844 });
    expect(await submitOverlay(page).evaluate(element => element.matches(":modal"))).toBe(true);
    const animation = () => submitOverlay(page).locator(".live").first().evaluate(element => getComputedStyle(element).animationName);
    await expect.poll(animation).toBe("contact-send-trace");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect.poll(animation).toBe("none");
    await page.keyboard.press("Escape");
    await expect(submitOverlay(page)).toBeVisible();
    await page.locator("#contact-form").evaluate((node: HTMLFormElement) => node.requestSubmit());
  } finally {
    release();
  }
  await expect(status(page)).toContainText("Сообщение отправлено. Номер обращения: PORT-42.");
  await expect(status(page)).toBeFocused();
  await expect(page.getByLabel("Сообщение", { exact: true })).toHaveValue("");
  await expect(submit(page)).toBeEnabled();
  await expect(submitOverlay(page)).toBeHidden();
  expect(requests).toBe(1);
});

test("requires a fresh captcha after expiration and a rejected submission", async ({ page, baseURL }) => {
  const tokens: string[] = [];
  await mock(page, async route => {
    tokens.push(route.request().postDataJSON().captchaToken);
    if (tokens.length === 1) await respond(route, 400, { status: "captcha_required" });
    else await respond(route, 200, { status: "accepted", reference: "PORT-43" });
  });
  await visit(page, baseURL);
  await fill(page);
  await submit(page).click();
  await expect(captchaStatus(page)).toContainText("Подтвердите");
  await captcha(page).click();
  await page.evaluate(() => Reflect.get(window, "expireCaptcha")());
  await expect(captchaStatus(page)).toContainText("истекла");
  await submit(page).click();
  expect(tokens).toEqual([]);
  await captcha(page).click();
  await submit(page).click();
  await expect(status(page)).toContainText("Пройдите её заново");
  await expect(page.locator("#contact-captcha")).toHaveAttribute("data-reset", "2");
  await expect(page.getByLabel("Сообщение", { exact: true })).toHaveValue(text);
  await submit(page).click();
  expect(tokens).toEqual(["fixture-token-2"]);
  await captcha(page).click();
  await submit(page).click();
  await expect(status(page)).toContainText("PORT-43");
  expect(tokens).toEqual(["fixture-token-2", "fixture-token-3"]);
});

test("blocked captcha script offers direct contacts without sending the draft", async ({ page, baseURL }) => {
  let attempts = 0;
  await mock(page, async route => { attempts++; await respond(route, 400, {}); });
  await visit(page, baseURL, { endpoint: true, key: true, script: false });
  await fill(page);
  await submit(page).click();
  await expect(captchaStatus(page)).toContainText("Проверка на роботов недоступна");
  await expect(page.getByLabel("Сообщение", { exact: true })).toHaveValue(text);
  await expect(page.locator("#channels a.channel")).toHaveCount(3);
  expect(attempts).toBe(0);
});

for (const scenario of [
  { name: "captcha provider unavailable", code: 503, json: { status: "captcha_unavailable" }, copy: "Проверка на роботов недоступна" },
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
    await captcha(page).click();
    await submit(page).click();
    await expect(status(page)).toContainText(scenario.copy);
    await expect(page.getByLabel("Сообщение", { exact: true })).toHaveValue(text);
    await expect(page.getByLabel("Ваш email")).toHaveValue("ivan@example.test");
    await expect(page.locator("#channels").getByRole("link", { name: /Telegram/ })).toBeVisible();
    await expect(submit(page)).toBeEnabled();
    expect(requests).toBe(1);
  });
}
