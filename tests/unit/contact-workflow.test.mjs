import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import { workflow } from "../../integrations/n8n/contact/workflow.mjs";

const example = { name: "Иван", topic: "project", replyMethod: "email", replyContact: "ivan@example.test", message: "Хочу обсудить задачу." };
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
  for (const node of exported.nodes.filter(node => node.type.endsWith(".httpRequest"))) {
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
