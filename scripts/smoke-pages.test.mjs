import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { smokePages } from "./smoke-pages.mjs";

const sha = "a".repeat(40);
const staleSha = "b".repeat(40);
const prefix = "/andyvi-portfolio";
const cli = fileURLToPath(new URL("./smoke-pages.mjs", import.meta.url));
const faviconPath = "/prototype-36/assets/36-favicon.svg";
const favicon = await readFile(
  new URL(`../public${faviconPath}`, import.meta.url),
  "utf8",
);
const html = (body, status = 200) => [status, "text/html; charset=utf-8", body];
const release = (body) => [200, "text/plain; charset=utf-8", body];
const branded404 = html(
  '<h1 id="nf-title">Страница <span>не найдена</span></h1>',
  404,
);
const routes = new Map([
  ["/", html('<h1 id="offer-title">Интернет-магазины</h1>')],
  ["/works/", html("<h1 data-enter><span>Проекты</span></h1>")],
  ["/works/enterplan/", html("<h1><span>EnterPlan</span></h1>")],
  [faviconPath, [200, "image/svg+xml", favicon]],
  ["/release-sha.txt", release(sha)],
]);
const fast = {
  attempts: 2,
  delayMs: 0,
  requestTimeoutMs: 1_000,
  warn: () => {},
};

async function fixture(t, override = () => undefined) {
  const requests = [];
  const server = createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    requests.push(url);
    const route = url.pathname.startsWith(`${prefix}/`)
      ? url.pathname.slice(prefix.length)
      : null;
    const [status, type, body] =
      route === null
        ? html("<h1>Host root</h1>", 404)
        : (override(route, req, res) ?? routes.get(route) ?? branded404);
    if (status !== null)
      res.writeHead(status, { "Content-Type": type }).end(body);
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  t.after(
    () =>
      new Promise((resolve) => {
        server.close(resolve);
        server.closeAllConnections();
      }),
  );
  return {
    url: `http://127.0.0.1:${server.address().port}${prefix}`,
    requests,
  };
}

test("CLI verifies a prefixed release and requests the marker first", async (t) => {
  const { url, requests } = await fixture(t);
  const { stdout } = await promisify(execFile)(process.execPath, [
    cli,
    url,
    sha,
  ]);
  assert.match(stdout, new RegExp(`Verified Pages release ${sha}`));
  assert.equal(requests[0].pathname, `${prefix}/release-sha.txt`);
  assert.deepEqual(
    requests
      .slice(1)
      .map(({ pathname }) => pathname)
      .sort(),
    [
      "/",
      "/__pages-smoke-not-found__/",
      faviconPath,
      "/works/",
      "/works/enterplan/",
    ]
      .map((path) => prefix + path)
      .sort(),
  );
  assert.ok(
    requests.every(({ searchParams }) => searchParams.get("release") === sha),
  );
});

test("retries the release marker before probing routes", async (t) => {
  let markerReads = 0;
  const warnings = [];
  const { url, requests } = await fixture(t, (path) => {
    if (path === "/release-sha.txt" && ++markerReads === 1)
      return release(staleSha);
  });
  await smokePages(url, sha, {
    ...fast,
    warn: (message) => warnings.push(message),
  });
  assert.deepEqual(
    requests.slice(0, 2).map(({ pathname }) => pathname),
    Array(2).fill(`${prefix}/release-sha.txt`),
  );
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], new RegExp(staleSha));
});

test("never requests pages for a persistently stale release", async (t) => {
  const { url, requests } = await fixture(t, (path) => {
    if (path === "/release-sha.txt") return release(staleSha);
  });
  await assert.rejects(
    smokePages(url, sha, fast),
    new RegExp(`after 2 attempts: .*${sha}.*${staleSha}`),
  );
  assert.deepEqual(
    requests.map(({ pathname }) => pathname),
    Array(2).fill(`${prefix}/release-sha.txt`),
  );
});

test("fails when the current release has wrong route content, asset, or 404 status", async (t) => {
  const { url, requests } = await fixture(t, (path) => {
    if (path === "/works/enterplan/")
      return html("<h1><span>Different case</span></h1>");
    if (path === faviconPath) return html(favicon);
    if (path === "/__pages-smoke-not-found__/") return html(branded404[2]);
  });
  await assert.rejects(smokePages(url, sha, fast), (error) => {
    assert.match(error.message, /after 2 attempts/);
    assert.match(error.message, /enterplan\/: missing EnterPlan heading/);
    assert.match(
      error.message,
      /favicon\.svg: expected image\/svg\+xml, got text\/html/,
    );
    assert.match(error.message, /expected HTTP 404, got 200/);
    return true;
  });
  assert.equal(
    requests.filter(({ pathname }) => pathname.endsWith("/release-sha.txt"))
      .length,
    2,
  );
});

test("a generic HTTP 404 does not count as the branded page", async (t) => {
  const { url } = await fixture(t, (path) => {
    if (path === "/__pages-smoke-not-found__/")
      return html("<h1>Not found</h1>", 404);
  });
  await assert.rejects(
    smokePages(url, sha, fast),
    /missing branded 404 heading/,
  );
});

test("a hung response times out rather than blocking the smoke test", async (t) => {
  const { url } = await fixture(t, (path) => {
    if (path === "/release-sha.txt") return [null];
  });
  await assert.rejects(
    smokePages(url, sha, { ...fast, requestTimeoutMs: 50 }),
    /after 2 attempts: .*release-sha\.txt: .*timeout/i,
  );
});

test("CLI fails with a non-zero status for an invalid SHA", async (t) => {
  const { url, requests } = await fixture(t);
  await assert.rejects(
    promisify(execFile)(process.execPath, [cli, url, "short"]),
    { code: 1, stderr: /full lowercase Git commit SHA/ },
  );
  assert.equal(requests.length, 0);
});
