import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const validate = String.raw`const body = $input.first().json.body;
const allowed = ['name', 'topic', 'replyMethod', 'replyContact', 'message'];
const invalid = (fields = [], code = 400) => [{ json: { valid: false, code, response: { status: 'invalid', fields } } }];
if (!body || typeof body !== 'object' || Array.isArray(body)) return invalid();
if (Buffer.byteLength(JSON.stringify(body), 'utf8') > 16384) return invalid([], 413);
if (Object.keys(body).some(key => key !== 'captchaToken' && !allowed.includes(key))) return invalid();
const values = Object.fromEntries(allowed.map(key => [key, typeof body[key] === 'string' ? body[key].trim() : '']));
const { name, topic, replyMethod, replyContact } = values;
const message = values.message.replace(/\r\n?/g, '\n');
const topics = new Map([['project', 'Проект'], ['vacancy', 'Вакансия'], ['other', 'Другое']]);
const email = /^[a-z0-9.!#$%&'*+/=?^_\x60{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i;
const telegram = /^@?[a-z][a-z0-9_]{3,31}$/i;
const fields = [];
if (!name || name.length > 80 || /[\x00-\x1f\x7f]/.test(name)) fields.push('name');
if (!topics.has(topic)) fields.push('topic');
if (!(replyMethod === 'email' && replyContact.length <= 254 && email.test(replyContact)) &&
    !(replyMethod === 'telegram' && telegram.test(replyContact))) fields.push('replyContact');
if (message.length < 10 || message.length > 3000 || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(message)) fields.push('message');
if (fields.length) return invalid(fields);
const captchaToken = body.captchaToken;
if (typeof captchaToken !== 'string' || !/^[\x21-\x7e]{1,4096}$/.test(captchaToken)) {
  return [{ json: { valid: false, code: 400, response: { status: 'captcha_required' } } }];
}
const reference = 'PORT-' + $execution.id;
const replyTo = replyMethod === 'email' ? replyContact : '';
const contact = replyTo || '@' + replyContact.replace(/^@/, '');
const text = ['Обращение ' + reference, 'Тема: ' + topics.get(topic), 'Имя: ' + name,
  'Ответить (' + (replyTo ? 'Email' : 'Telegram') + '): ' + contact, '', message].join('\n');
if (text.length > 4096) return invalid(['message']);
return [{ json: { valid: true, reference, replyTo, subject: reference + ' · ' + topics.get(topic), text } }];`;

const assessCaptcha = `const result = $input.first().json;
const { status, host } = result.body ?? {};
if (result.statusCode === 200 && status === 'ok' && typeof host === 'string' && host.trim()) {
  return [{ json: { verified: true } }];
}
const rejected = result.statusCode === 200 && status === 'failed';
return [{ json: { verified: false, code: rejected ? 400 : 503,
  response: { status: rejected ? 'captcha_required' : 'captcha_unavailable' } } }];`;

const summarize = `const reference = $('Validate contact').first().json.reference;
const outcome = result => {
  if (result?.statusCode !== 200 || result.body?.reference !== reference) return 'unknown';
  return ['accepted', 'rejected'].includes(result.body.outcome) ? result.body.outcome : 'unknown';
};
const smtp = outcome($('Call SMTP transport').first().json);
const telegram = outcome($input.first().json);
const status = [smtp, telegram].includes('accepted') ? 'accepted' :
  smtp === 'rejected' && telegram === 'rejected' ? 'rejected' : 'unknown';
return [{ json: { code: status === 'accepted' ? 200 : status === 'rejected' ? 503 : 504, response: { status, reference } } }];`;

const smtpOutcome = String.raw`const result = $input.first().json;
const reference = $('SMTP ingress').first().json.body.reference;
const error = typeof result.error === 'string' ? result.error : result.error?.message || '';
const outcome = Array.isArray(result.accepted) && result.accepted.length ? 'accepted' :
  Array.isArray(result.rejected) && result.rejected.length || /\b[45]\d\d\b(?=\s|[-:])|No recipients defined/i.test(error) ? 'rejected' : 'unknown';
return [{ json: { reference, outcome } }];`;

const telegramOutcome = String.raw`const result = $input.first().json;
const reference = $('Telegram ingress').first().json.body.reference;
const error = typeof result.error === 'string' ? result.error : result.error?.message || '';
const outcome = result.ok === true && Number.isInteger(result.result?.message_id) ? 'accepted' :
  /\b(?:400|401|403|404|429)\b(?=\s|[-:])|^(?:bad request|unauthorized|forbidden|too many requests|not found)\b/i.test(error) ? 'rejected' : 'unknown';
return [{ json: { reference, outcome } }];`;

function node(name, type, typeVersion, parameters, position, options = {}) {
  return { id: name.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-"), name, type: `n8n-nodes-base.${type}`, typeVersion, position, parameters, ...options };
}
const pathPrefix = "portfolio-contact-v1";
const helperPrefix = "portfolio-contact-internal-v1-";
const webhook = (name, path, position, internal = false) => node(name, "webhook", 2.1, {
  httpMethod: "POST", path, ...(internal ? { authentication: "headerAuth" } : {}),
  responseMode: "responseNode", options: {},
}, position, { webhookId: path });
const code = (name, jsCode, position) => node(name, "code", 2, { jsCode }, position);
const response = (name, position, transport = false) => node(name, "respondToWebhook", 1.4, {
  respondWith: "json", responseBody: transport ? "={{ $json }}" : "={{ $json.response }}",
  options: transport ? {} : { responseCode: "={{ $json.code }}" },
}, position);
const body = name => `$('${name}').first().json.body`;
const payload = "={{ JSON.stringify($('Validate contact').first().json) }}";
const call = (name, channel, position) => node(name, "httpRequest", 4.2, {
  method: "POST", url: `http://127.0.0.1:5678/webhook/${helperPrefix}${channel}`,
  authentication: "genericCredentialType", genericAuthType: "httpHeaderAuth",
  sendBody: true, specifyBody: "json", jsonBody: payload,
  options: { timeout: 6500, response: { response: { fullResponse: true, neverError: true, responseFormat: "json" } } },
}, position, { onError: "continueRegularOutput" });

const connected = (...names) => [{ node: names[0], type: "main", index: 0 }];
const chain = (...names) => Object.fromEntries(names.slice(0, -1).map((name, i) => [name, { main: [connected(names[i + 1])] }]));

export const workflow = {
  name: "Portfolio Contact Delivery v1",
  active: false,
  settings: {
    executionOrder: "v1", executionTimeout: 19,
    saveDataErrorExecution: "none", saveDataSuccessExecution: "none", saveManualExecutions: false, saveExecutionProgress: false,
  },
  nodes: [
    webhook("Contact ingress", pathPrefix, [0, 0]),
    code("Validate contact", validate, [220, 0]),
    node("Valid request?", "if", 2.2, { conditions: { options: { typeValidation: "strict", version: 2, caseSensitive: true },
      conditions: [{ id: "validated", leftValue: "={{ $json.valid }}", rightValue: "", operator: { type: "boolean", operation: "true", singleValue: true } }], combinator: "and" }, options: {} }, [440, 0]),
    node("Check SmartCaptcha", "httpRequest", 4.2, {
      method: "POST", url: "https://smartcaptcha.cloud.yandex.ru/validate",
      authentication: "genericCredentialType", genericAuthType: "httpCustomAuth",
      // Keep an object body so n8n Custom Auth merges its secret before Axios form-encodes it.
      sendBody: true, contentType: "json", specifyBody: "keypair",
      sendHeaders: true, headerParameters: { parameters: [{ name: "Content-Type", value: "application/x-www-form-urlencoded" }] },
      bodyParameters: { parameters: [{ name: "token", value: `={{ ${body("Contact ingress")}.captchaToken }}` }] },
      options: { timeout: 3000, redirect: { redirect: { followRedirects: false } },
        response: { response: { fullResponse: true, neverError: true, responseFormat: "json" } } },
    }, [660, -100], { onError: "continueRegularOutput" }),
    code("Assess SmartCaptcha", assessCaptcha, [880, -100]),
    node("Verified captcha?", "if", 2.2, { conditions: { options: { typeValidation: "strict", version: 2, caseSensitive: true },
      conditions: [{ id: "verified", leftValue: "={{ $json.verified }}", rightValue: "", operator: { type: "boolean", operation: "true", singleValue: true } }], combinator: "and" }, options: {} }, [1100, -100]),
    response("Reply with captcha result", [1320, 120]),
    call("Call SMTP transport", "smtp", [1320, -100]),
    call("Call Telegram transport", "telegram", [1540, -100]),
    code("Resolve delivery", summarize, [1760, -100]),
    response("Reply with delivery result", [1980, -100]),
    response("Reply with validation result", [660, 120]),
    webhook("SMTP ingress", `${helperPrefix}smtp`, [0, 400], true),
    node("Send complete email", "emailSend", 2.1, { operation: "send", fromEmail: "sender@example.invalid", toEmail: "andyv@inbox.ru",
      emailFormat: "text", subject: `={{ ${body("SMTP ingress")}.subject }}`, text: `={{ ${body("SMTP ingress")}.text }}`,
      options: { appendAttribution: false, replyTo: `={{ ${body("SMTP ingress")}.replyTo }}` },
    }, [220, 400], { onError: "continueRegularOutput" }),
    code("Read SMTP outcome", smtpOutcome, [440, 400]),
    response("Reply from SMTP transport", [660, 400], true),
    webhook("Telegram ingress", `${helperPrefix}telegram`, [0, 640], true),
    node("Send complete Telegram message", "telegram", 1.2, { resource: "message", operation: "sendMessage", chatId: "SET_PRIVATE_TELEGRAM_CHAT_ID",
      text: `={{ ${body("Telegram ingress")}.text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;') }}`,
      additionalFields: { appendAttribution: false, disable_web_page_preview: true, parse_mode: "HTML" },
    }, [220, 640], { onError: "continueRegularOutput" }),
    code("Read Telegram outcome", telegramOutcome, [440, 640]),
    response("Reply from Telegram transport", [660, 640], true),
  ],
  connections: {
    ...chain("Contact ingress", "Validate contact", "Valid request?"),
    "Valid request?": { main: [connected("Check SmartCaptcha"), connected("Reply with validation result")] },
    ...chain("Check SmartCaptcha", "Assess SmartCaptcha", "Verified captcha?"),
    "Verified captcha?": { main: [connected("Call SMTP transport"), connected("Reply with captcha result")] },
    ...chain("Call SMTP transport", "Call Telegram transport", "Resolve delivery", "Reply with delivery result"),
    ...chain("SMTP ingress", "Send complete email", "Read SMTP outcome", "Reply from SMTP transport"),
    ...chain("Telegram ingress", "Send complete Telegram message", "Read Telegram outcome", "Reply from Telegram transport"),
  },
  pinData: {},
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const data = `${JSON.stringify(workflow, null, 2)}\n`;
  if (process.argv.includes("--check")) {
    if (readFileSync(new URL("portfolio-contact.json", import.meta.url), "utf8").replaceAll("\r\n", "\n") !== data) {
      throw new Error("Regenerate portfolio-contact.json from workflow.mjs");
    }
  } else {
    process.stdout.write(data);
  }
}
