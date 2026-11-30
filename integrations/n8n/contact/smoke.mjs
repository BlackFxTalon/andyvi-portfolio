import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { workflow } from "./workflow.mjs";

// Local test only: throwaway containers, isolated bridge, fake SmartCaptcha/SMTP/Telegram.
const id = `portfolio-contact-${process.pid}`;
const n8n = `${id}-n8n`;
const runners = `${id}-runners`;
const transports = `${id}-transports`;
const temp = mkdtempSync(join(tmpdir(), "portfolio-contact-"));
const workflowId = "PortContactSmoke";
const n8nImage = "docker.n8n.io/n8nio/n8n:2.49.8";
const secret = () => randomBytes(24).toString("hex");
const token = secret();
const docker = (...args) => execFileSync("docker", args, { encoding: "utf8", timeout: 55000, stdio: ["ignore", "pipe", "pipe"] }).trim();
const request = (url, method = "GET", data) => JSON.parse(docker("exec", n8n, "node", "-e", `
  const r=await fetch(${JSON.stringify(url)}, { method:${JSON.stringify(method)}, signal:AbortSignal.timeout(25000),
    headers:{'content-type':'application/json'}, ${data === undefined ? "" : `body:JSON.stringify(${JSON.stringify(data)})`} });
  const text = await r.text(); let body; try { body=JSON.parse(text); } catch { body=text; }
  console.log(JSON.stringify({status:r.status,body}));`));
const app = "http://127.0.0.1:5678";
const fake = "http://fake:8080";

async function ready() {
  for (let i = 0; i < 30; i++) {
    try { if (request(`${app}/healthz/readiness`).status === 200) return; } catch { /* waiting for n8n */ }
    await sleep(750);
  }
  throw new Error("Isolated n8n instance did not become ready");
}
function fixture(name, content) {
  const path = join(temp, `${name}.json`);
  writeFileSync(path, JSON.stringify(content));
  docker("cp", path, `${n8n}:/tmp/${name}.json`);
}
function credential(id, name, type, data) { return { id, name, type, data }; }
let networkCreated = false;
const started = [];
function start(name, ...args) {
  docker("run", "-d", "--name", name, "--network", id, ...args);
  started.push(name);
}
try {
  docker("network", "create", "--internal", id);
  networkCreated = true;
  start(transports, "--network-alias", "fake", "--entrypoint", "node", n8nImage, "-e", "setInterval(()=>{}, 20000)");
  docker("cp", fileURLToPath(new URL("smoke-transports.mjs", import.meta.url)), `${transports}:/tmp/smoke-transports.mjs`);
  docker("exec", "-d", transports, "node", "/tmp/smoke-transports.mjs");
  start(n8n, "--network-alias", "app", "-e", "N8N_SECURE_COOKIE=false", "-e", "N8N_DIAGNOSTICS_ENABLED=false",
    "-e", "N8N_RUNNERS_MODE=external", "-e", "N8N_RUNNERS_BROKER_LISTEN_ADDRESS=0.0.0.0", "-e", `N8N_RUNNERS_AUTH_TOKEN=${token}`,
    "-e", "EXECUTIONS_DATA_PRUNE_HARD_DELETE_INTERVAL=1", "-e", `N8N_ENCRYPTION_KEY=${secret()}`, n8nImage);
  await ready();
  const owner = request(`${app}/rest/owner/setup`, "POST", {
    email: "owner@example.test", firstName: "Test", lastName: "Owner", password: `A1a${secret()}`,
  });
  assert.equal(owner.status, 200, "fixture owner setup");
  const headers = credential("SmokeHeaderCred1", "Smoke Header", "httpHeaderAuth", { name: "X-Test-Transport", value: secret() });
  const smtp = credential("SmokeEmailCred01", "Smoke SMTP", "smtp", { host: "fake", port: 2525, secure: false });
  const telegram = credential("SmokeTeleCred001", "Smoke Telegram", "telegramApi", { accessToken: "test-token", baseUrl: fake });
  const captcha = credential("SmokeCaptcha0001", "Smoke SmartCaptcha", "httpCustomAuth", { json: JSON.stringify({ body: { secret: "fixture-secret+value" } }) });
  const bound = structuredClone(workflow);
  bound.id = workflowId;
  for (const node of bound.nodes) {
    if (node.name === "Check SmartCaptcha") {
      node.credentials = { httpCustomAuth: { id: captcha.id, name: captcha.name } };
      node.parameters.url = `${fake}/validate`;
    } else if (node.parameters.authentication) {
      node.credentials = { httpHeaderAuth: { id: headers.id, name: headers.name } };
    }
    if (node.name === "Send complete email") {
      node.credentials = { smtp: { id: smtp.id, name: smtp.name } };
      node.parameters.fromEmail = "sender@example.test";
      node.parameters.toEmail = "recipient@example.test";
    }
    if (node.name === "Send complete Telegram message") {
      node.credentials = { telegramApi: { id: telegram.id, name: telegram.name } };
      node.parameters.chatId = "1234";
    }
  }
  fixture("smoke-credentials", [headers, smtp, telegram, captcha]);
  fixture("smoke-workflow", [bound]);
  docker("exec", n8n, "n8n", "import:credentials", "--input=/tmp/smoke-credentials.json");
  docker("exec", n8n, "n8n", "import:workflow", "--input=/tmp/smoke-workflow.json");
  docker("exec", n8n, "n8n", "publish:workflow", `--id=${workflowId}`);
  docker("restart", n8n);
  await ready();
  start(runners, "-e", `N8N_RUNNERS_AUTH_TOKEN=${token}`, "-e", "N8N_RUNNERS_TASK_BROKER_URI=http://app:5679", "n8nio/runners:2.49.8");

  const url = `${app}/webhook/portfolio-contact-v1`;
  const payload = { name: "Fixture", topic: "vacancy", replyMethod: "email", replyContact: "visitor@example.test", message: "Literal <tag> & _closing_ [link] plain text.", captchaToken: "fixture+token/=" };
  request(`${fake}/scenario`, "POST", {});
  const rejectedInput = request(url, "POST", { ...payload, toEmail: "override@example.test" });
  assert.deepEqual(rejectedInput, { status: 400, body: { status: "invalid", fields: [] } });
  const tooLarge = request(url, "POST", { ...payload, message: "я".repeat(9000) });
  assert.equal(tooLarge.status, 413);
  for (const channel of ["smtp", "telegram"]) {
    const attempt = request(`${app}/webhook/portfolio-contact-internal-v1-${channel}`, "POST", payload);
    assert.ok([401, 403].includes(attempt.status), `${channel} must require header auth`);
  }
  assert.deepEqual(request(url, "POST", { ...payload, captchaToken: undefined }), { status: 400, body: { status: "captcha_required" } });
  assert.deepEqual(request(`${fake}/captures`).body, { captchaRequests: 0, smtpConnections: 0, telegramRequests: 0 });
  for (const [captcha, status, response] of [["reject", 400, "captcha_required"], ["unavailable", 503, "captcha_unavailable"],
    ["malformed", 503, "captcha_unavailable"], ["stall", 503, "captcha_unavailable"]]) {
    request(`${fake}/scenario`, "POST", { captcha });
    assert.deepEqual(request(url, "POST", payload), { status, body: { status: response } });
    assert.deepEqual(request(`${fake}/captures`).body, { captchaRequests: 1, smtpConnections: 0, telegramRequests: 0 });
  }
  console.log("Invalid, unauthorized and unverified submissions did not call either transport");

  for (const [label, smtp, telegram, status, response] of [
    ["both accept", "accept", "accept", 200, "accepted"],
    ["SMTP only", "accept", "reject", 200, "accepted"],
    ["Telegram only", "reject", "accept", 200, "accepted"],
    ["both reject", "reject", "reject", 503, "rejected"],
    ["SMTP times out, Telegram still attempted", "stall", "accept", 200, "accepted"],
    ["SMTP times out, Telegram rejects", "stall", "reject", 504, "unknown"],
  ]) {
    request(`${fake}/scenario`, "POST", { smtp, telegram });
    const actual = request(url, "POST", payload);
    assert.equal(actual.status, status, `${label}: ${JSON.stringify(actual)}`);
    assert.equal(actual.body.status, response, label);
    assert.match(actual.body.reference, /^PORT-\d+$/);
    const received = request(`${fake}/captures`).body;
    assert.equal(received.captchaRequests, 1, label);
    assert.equal(received.smtpConnections, 1, label);
    assert.equal(received.telegramRequests, 1, label);
    assert.equal(received.telegram.chat_id, "1234", label);
    assert.match(received.telegram.text, /Literal &lt;tag&gt; &amp; _closing_ \[link\] plain text\./);
    assert.ok(received.telegram.text.includes(actual.body.reference));
    if (smtp === "accept") {
      assert.equal(received.sender, "MAIL FROM:<sender@example.test>");
      assert.equal(received.recipient, "RCPT TO:<recipient@example.test>");
      assert.match(received.email, /Reply-To: visitor@example.test/);
      const body = received.email.replaceAll(/=\r?\n/g, "");
      assert.ok(body.includes(actual.body.reference) && body.includes(payload.message));
    }
    console.log(`PASS ${label}: ${status}/${response}`);
  }
  // The response can precede execution finalization. n8n hides completed
  // executions first, then deletes their in-flight records on its pruning cycle.
  const retention = `const {DatabaseSync}=require('node:sqlite');
    const db=new DatabaseSync('/home/node/.n8n/database.sqlite',{readOnly:true});
    console.log(JSON.stringify({ visible:db.prepare('SELECT count(*) AS n FROM execution_entity WHERE deletedAt IS NULL').get().n,
      data:db.prepare('SELECT count(*) AS n FROM execution_data').get().n }));`;
  const deadline = Date.now() + 100_000;
  let stored;
  do {
    stored = JSON.parse(docker("exec", n8n, "node", "-e", retention));
    if (stored.visible === 0 && stored.data === 0) break;
    await sleep(2500);
  } while (Date.now() < deadline);
  assert.deepEqual(stored, { visible: 0, data: 0 }, "finished executions must be hidden and their data pruned");
  console.log("No visible execution history; temporary database records were pruned");
} catch (error) {
  for (const name of started) {
    try { console.error(`${name}:\n${docker("logs", "--tail", "18", name)}`); } catch { /* preserve the original error */ }
  }
  throw error;
} finally {
  for (const name of started.reverse()) {
    try { docker("rm", "-fv", name); } catch { /* cleanup best effort */ }
  }
  if (networkCreated) docker("network", "rm", id);
  rmSync(temp, { recursive: true, force: true });
}
