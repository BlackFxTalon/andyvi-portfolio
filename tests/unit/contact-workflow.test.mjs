import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import { workflow } from "../../integrations/n8n/contact/workflow.mjs";

const example = { name: "Иван", topic: "project", replyMethod: "email", replyContact: "ivan@example.test", message: "Хочу обсудить задачу.", captchaToken: "fixture+token/=" };
const reference = "PORT-312";
const run = (name, input, nodes = {}) => {
  const node = workflow.nodes.find(node => node.name === name);
  const output = vm.runInNewContext(`(() => {${node.parameters.jsCode}})()`, {
    Buffer, $execution: { id: "312" }, $input: { first: () => ({ json: input }) }, $: name => ({ first: () => ({ json: nodes[name] }) }),
  }, { timeout: 1000 });
  return JSON.parse(JSON.stringify(output[0].json));
};
const validate = body => run("Validate contact", { body });

test("n8n export matches the source and is inactive with no credentials or execution retention", () => {
  const exported = JSON.parse(readFileSync(new URL("../../integrations/n8n/contact/portfolio-contact.json", import.meta.url), "utf8"));
  assert.deepEqual(exported, workflow);
  assert.equal(exported.active, false);
  for (const node of exported.nodes) assert.ok(!node.credentials);
  for (const key of ["saveDataErrorExecution", "saveDataSuccessExecution"]) assert.equal(exported.settings[key], "none");
  for (const key of ["saveManualExecutions", "saveExecutionProgress"]) assert.equal(exported.settings[key], false);
  const webhooks = exported.nodes.filter(node => node.type.endsWith(".webhook"));
  assert.equal(webhooks.length, 3);
  for (const node of webhooks.slice(1)) assert.equal(node.parameters.authentication, "headerAuth");
  for (const node of exported.nodes.filter(node => node.name.startsWith("Call "))) {
    assert.match(node.parameters.url, /^http:\/\/127\.0\.0\.1:5678\/webhook\/portfolio-contact-internal-v1-/);
    assert.equal(node.parameters.options.timeout, 6500);
    assert.equal(node.onError, "continueRegularOutput");
  }
});

test("server rejects invalid fields, unrecognized keys, malformed objects and oversize JSON", () => {
  for (const [body, fields] of [
    [{ ...example, name: "Alice\nother" }, ["name"]],
    [{ ...example, topic: "admin" }, ["topic"]],
    [{ ...example, replyMethod: "max" }, ["replyContact"]],
    [{ ...example, replyContact: "a@example.test, b@example.test" }, ["replyContact"]],
    [{ ...example, replyMethod: "telegram", replyContact: "https://t.me/example" }, ["replyContact"]],
    [{ ...example, toEmail: "other@example.test" }, []],
    [{ ...example, chatId: "123" }, []],
    [{ ...example, message: "x".repeat(3001) }, ["message"]],
    [{ ...example, message: {} }, ["message"]],
    [[], []],
  ]) assert.deepEqual(validate(body), { valid: false, code: 400, response: { status: "invalid", fields } });
  assert.equal(validate({ ...example, message: "я".repeat(9000) }).code, 413);
});

test("SmartCaptcha gates both transports and sends only the verification token with a credential", () => {
  const captcha = workflow.nodes.find(node => node.name === "Check SmartCaptcha");
  assert.equal(captcha.parameters.url, "https://smartcaptcha.cloud.yandex.ru/validate");
  assert.equal(captcha.parameters.method, "POST");
  assert.equal(captcha.parameters.genericAuthType, "httpCustomAuth");
  assert.equal(captcha.parameters.options.timeout, 3000);
  assert.equal(captcha.parameters.options.redirect.redirect.followRedirects, false);
  assert.deepEqual(captcha.parameters.bodyParameters.parameters, [{ name: "token", value: "={{ $('Contact ingress').first().json.body.captchaToken }}" }]);
  const outputs = name => workflow.connections[name].main.map(branch => branch.map(connection => connection.node));
  assert.deepEqual(outputs("Valid request?"), [["Check SmartCaptcha"], ["Reply with validation result"]]);
  assert.deepEqual(outputs("Check SmartCaptcha"), [["Assess SmartCaptcha"]]);
  assert.deepEqual(outputs("Assess SmartCaptcha"), [["Verified captcha?"]]);
  assert.deepEqual(outputs("Verified captcha?"), [["Call SMTP transport"], ["Reply with captcha result"]]);
  assert.deepEqual(outputs("Call SMTP transport"), [["Call Telegram transport"]]);
  assert.ok(!Object.hasOwn(validate(example), "captchaToken"));
});

test("missing, rejected, malformed and unavailable captcha results fail closed", () => {
  const required = { code: 400, response: { status: "captcha_required" } };
  for (const captchaToken of [undefined, "", " ", "token\n", {}, "x".repeat(4097)]) {
    assert.deepEqual(validate({ ...example, captchaToken }), { valid: false, ...required });
  }
  const assess = result => run("Assess SmartCaptcha", result);
  assert.deepEqual(assess({ statusCode: 200, body: { status: "ok", host: "example.test" } }), { verified: true });
  assert.deepEqual(assess({ statusCode: 200, body: { status: "failed", message: "Invalid or expired Token." } }), { verified: false, ...required });
  for (const result of [{ error: "timeout" }, { statusCode: 500, body: { status: "ok", host: "example.test" } },
    { statusCode: 200, body: "bad JSON" }, { statusCode: 200, body: { status: "ok", host: "" } }]) {
    assert.deepEqual(assess(result), { verified: false, code: 503, response: { status: "captcha_unavailable" } });
  }
});

test("full Unicode payload stays below the Telegram limit and email is Reply-To only", () => {
  const message = "🙂".repeat(1500);
  const result = validate({ ...example, name: "А".repeat(80), replyContact: `${"x".repeat(64)}@${"y".repeat(60)}.${"w".repeat(60)}.${"z".repeat(60)}.ru`, message });
  assert.equal(result.valid, true);
  assert.ok(result.text.endsWith(message));
  assert.ok(result.text.length <= 4096);
  assert.match(result.text, /PORT-312\nТема: Проект\nИмя:/);
  const telegram = validate({ ...example, replyMethod: "telegram", replyContact: "ivan_dev" });
  assert.match(telegram.text, /Ответить \(Telegram\): @ivan_dev/);
  assert.equal(telegram.replyTo, "");
});

test("release results require an explicit channel acknowledgement for this reference", () => {
  const channel = outcome => ({ statusCode: 200, body: { reference, outcome } });
  const report = (smtp, telegram) => run("Resolve delivery", telegram, {
    "Validate contact": { reference }, "Call SMTP transport": smtp,
  });
  for (const [smtp, telegram] of [["accepted", "rejected"], ["rejected", "accepted"], ["accepted", "unknown"], ["accepted", "accepted"]]) {
    assert.deepEqual(report(channel(smtp), channel(telegram)), { code: 200, response: { status: "accepted", reference } });
  }
  assert.equal(report(channel("rejected"), channel("rejected")).code, 503);
  assert.equal(report(channel("rejected"), { error: "timeout" }).code, 504);
  assert.equal(report({ statusCode: 200, body: { message: "Workflow was started" } }, channel("rejected")).code, 504);
  assert.equal(report({ statusCode: 200, body: { outcome: "accepted", reference: "PORT-999" } }, channel("rejected")).code, 504);
});

test("native transport outcomes do not regard generic success or network failures as acceptance", () => {
  const outcome = (target, input) => run(`Read ${target} outcome`, input, { [`${target} ingress`]: { body: { reference } } }).outcome;
  assert.equal(outcome("SMTP", { accepted: ["test@example.test"] }), "accepted");
  assert.equal(outcome("SMTP", { error: "Message failed: 550 Delivery rejected" }), "rejected");
  assert.equal(outcome("SMTP", { error: "Connection timed out" }), "unknown");
  assert.equal(outcome("Telegram", { ok: true, result: { message_id: 5 } }), "accepted");
  assert.equal(outcome("Telegram", { error: "Bad Request: chat not found" }), "rejected");
  assert.equal(outcome("Telegram", { ok: true }), "unknown");
});
