import { setTimeout as wait } from "node:timers/promises";
import { pathToFileURL } from "node:url";

const checks = [
  [
    "",
    200,
    "text/html",
    /<h1\b[^>]*\bid="offer-title"/i,
    "portfolio home heading",
  ],
  [
    "works/",
    200,
    "text/html",
    /<h1\b[^>]*>\s*<span>Проекты<\/span>/i,
    "projects heading",
  ],
  [
    "works/enterplan/",
    200,
    "text/html",
    /<h1\b[^>]*>\s*<span>EnterPlan<\/span>/i,
    "EnterPlan heading",
  ],
  [
    "prototype-36/assets/36-favicon.svg",
    200,
    "image/svg+xml",
    /<svg\b[^>]*>[\s\S]*<\/svg>/i,
    "SVG markup",
  ],
  [
    "__pages-smoke-not-found__/",
    404,
    "text/html",
    /<h1\b[^>]*\bid="nf-title"[^>]*>\s*Страница\s*<span>не найдена<\/span>/i,
    "branded 404 heading",
  ],
];

function siteBase(pageUrl) {
  const base = new URL(pageUrl);
  if (
    !["http:", "https:"].includes(base.protocol) ||
    base.username ||
    base.password ||
    base.search ||
    base.hash
  ) {
    throw new Error(
      "Expected an HTTP(S) deployment URL without credentials, query, or fragment",
    );
  }
  if (!base.pathname.endsWith("/")) base.pathname += "/";
  return base;
}

export async function smokePages(
  pageUrl,
  expectedSha,
  {
    attempts = 12,
    delayMs = 10_000,
    requestTimeoutMs = 5_000,
    warn = console.error,
  } = {},
) {
  if (!/^[a-f\d]{40}$/.test(expectedSha))
    throw new Error("Expected a full lowercase Git commit SHA");
  const base = siteBase(pageUrl);

  async function read(path, status, mediaType) {
    const url = new URL(path, base);
    // Key CDN caches by release and request revalidation, including after a stale read.
    url.searchParams.set("release", expectedSha);
    try {
      const response = await fetch(url, {
        redirect: "manual",
        cache: "no-store",
        signal: AbortSignal.timeout(requestTimeoutMs),
      });
      if (response.status !== status) {
        await response.body?.cancel();
        throw new Error(`expected HTTP ${status}, got ${response.status}`);
      }
      const type = response.headers
        .get("content-type")
        ?.split(";", 1)[0]
        .trim()
        .toLowerCase();
      if (type !== mediaType) {
        await response.body?.cancel();
        throw new Error(
          `expected ${mediaType}, got ${type || "no content type"}`,
        );
      }
      return await response.text();
    } catch (error) {
      throw new Error(`${url.pathname}: ${error.message}`, { cause: error });
    }
  }

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const actualSha = await read("release-sha.txt", 200, "text/plain");
      if (actualSha !== expectedSha) {
        throw new Error(
          `release-sha.txt: expected ${expectedSha}, got ${JSON.stringify(actualSha.slice(0, 80))}`,
        );
      }
      const results = await Promise.allSettled(
        checks.map(async ([path, status, type, pattern, label]) => {
          const html = await read(path, status, type);
          if (!pattern.test(html))
            throw new Error(
              `${new URL(path, base).pathname}: missing ${label}`,
            );
        }),
      );
      const failures = results.filter((result) => result.status === "rejected");
      if (failures.length)
        throw new Error(
          failures.map(({ reason }) => reason.message).join("; "),
        );
      return;
    } catch (error) {
      if (attempt === attempts) {
        throw new Error(
          `Pages smoke failed for ${expectedSha} at ${base} after ${attempts} attempts: ${error.message}`,
        );
      }
      warn(
        `Pages smoke attempt ${attempt}/${attempts}: ${error.message}; retrying`,
      );
      await wait(delayMs);
    }
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const [, , pageUrl, expectedSha, ...extra] = process.argv;
  try {
    if (!pageUrl || !expectedSha || extra.length) {
      throw new Error(
        "Usage: node scripts/smoke-pages.mjs <deployment-url> <expected-commit-sha>",
      );
    }
    await smokePages(pageUrl, expectedSha);
    console.log(`Verified Pages release ${expectedSha} at ${pageUrl}`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
