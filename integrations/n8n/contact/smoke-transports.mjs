import { createServer as httpServer } from "node:http";
import { createServer as tcpServer } from "node:net";
import { createInterface } from "node:readline";

let scenario = {};
let captured = {};
httpServer(async (req, res) => {
  res.setHeader("content-type", "application/json");
  if (req.url === "/captures") return res.end(JSON.stringify(captured));
  const chunks = [];
  for await (const part of req) chunks.push(part);
  const raw = Buffer.concat(chunks).toString();
  if (req.url === "/validate") {
    captured.captchaRequests++;
    const form = new URLSearchParams(raw);
    if (req.method !== "POST" || !req.headers["content-type"]?.startsWith("application/x-www-form-urlencoded") ||
        form.size !== 2 || form.get("token") !== "fixture+token/=" || form.get("secret") !== "fixture-secret+value") {
      res.writeHead(422);
      return res.end("{}");
    }
    if (scenario.captcha === "stall") return;
    if (scenario.captcha === "malformed") return res.end("not JSON");
    if (scenario.captcha === "unavailable") { res.writeHead(503); return res.end("{}"); }
    if (scenario.captcha === "reject") return res.end(JSON.stringify({ status: "failed" }));
    return res.end(JSON.stringify({ status: "ok", host: "portfolio.example.test" }));
  }
  const data = JSON.parse(raw || "{}");
  if (req.url === "/scenario") {
    scenario = data;
    captured = { captchaRequests: 0, smtpConnections: 0, telegramRequests: 0 };
    return res.end("{}");
  }
  if (req.url !== "/bottest-token/sendMessage") { res.writeHead(404); return res.end("{}"); }
  captured.telegramRequests = (captured.telegramRequests || 0) + 1;
  captured.telegram = data;
  if (scenario.telegram === "reject") {
    res.writeHead(400);
    return res.end(JSON.stringify({ ok: false, error_code: 400, description: "Bad Request: chat not found" }));
  }
  return res.end(JSON.stringify({ ok: true, result: { message_id: 22 } }));
}).listen(8080, "0.0.0.0");

tcpServer(socket => {
  captured.smtpConnections = (captured.smtpConnections || 0) + 1;
  socket.on("error", () => {});
  if (scenario.smtp === "stall") return;
  const send = line => socket.write(line + "\r\n");
  const lines = createInterface({ input: socket });
  let content = null;
  send("220 contact.test SMTP ready");
  lines.on("line", line => {
    if (content) {
      if (line === ".") {
        captured.email = content.join("\r\n");
        content = null;
        return send("250 Accepted");
      }
      content.push(line);
      return;
    }
    if (/^EHLO|^HELO/i.test(line)) return send("250 contact.test");
    if (/^MAIL FROM:/i.test(line)) { captured.sender = line; return send("250 OK"); }
    if (/^RCPT TO:/i.test(line)) {
      captured.recipient = line;
      return send(scenario.smtp === "reject" ? "550 Delivery rejected" : "250 OK");
    }
    if (/^DATA$/i.test(line)) { content = []; return send("354 Finish with dot"); }
    if (/^QUIT$/i.test(line)) { send("221 Bye"); return socket.end(); }
    send("500 Unsupported command");
  });
}).listen(2525, "0.0.0.0");
