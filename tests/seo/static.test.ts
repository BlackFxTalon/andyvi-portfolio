import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, it } from "node:test";

import { GET as robotsGet } from "../../src/pages/robots.txt.ts";
import { GET as sitemapGet } from "../../src/pages/sitemap.xml.ts";
import { caseSlugs } from "../../src/data/case-slugs.ts";

const site = new URL("https://andyvi.ru");
const canonicalRoutes = ["/", "/works", "/about", "/contacts", "/prices", ...caseSlugs.filter((slug) => slug !== "autoapp").map((slug) => `/works/${slug}`)];

async function responseText(responseOrPromise: Response | Promise<Response>): Promise<string> {
  const response = await responseOrPromise;

  assert.equal(response.status, 200);
  return response.text();
}

describe("SEO static contract", () => {
  it("emits robots.txt with production crawl access and sitemap pointer", async () => {
    const response = await robotsGet({ site } as Parameters<typeof robotsGet>[0]);
    const body = await responseText(response);

    assert.equal(response.headers.get("Content-Type"), "text/plain; charset=utf-8");
    assert.match(body, /^User-agent: \*/m);
    assert.match(body, /^Allow: \/$/m);
    assert.match(body, /^Sitemap: https:\/\/andyvi\.ru\/sitemap\.xml$/m);
    assert.doesNotMatch(body, /^Disallow: \/$/m);
  });

  it("blocks crawlers when the noindex deployment switch is enabled", async () => {
    const previousNoIndex = process.env.NO_INDEX;

    try {
      process.env.NO_INDEX = "true";
      const body = await responseText(robotsGet({ site } as Parameters<typeof robotsGet>[0]));

      assert.match(body, /^User-agent: \*/m);
      assert.match(body, /^Disallow: \/$/m);
      assert.doesNotMatch(body, /^Sitemap:/m);
    } finally {
      if (previousNoIndex === undefined) {
        delete process.env.NO_INDEX;
      } else {
        process.env.NO_INDEX = previousNoIndex;
      }
    }
  });

  it("emits a canonical production sitemap without 404 or query URLs", async () => {
    const response = await sitemapGet({ site } as Parameters<typeof sitemapGet>[0]);
    const body = await responseText(response);
    const locs = [...body.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1]);

    assert.equal(response.headers.get("Content-Type"), "application/xml; charset=utf-8");
    assert.match(body, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
    assert.deepEqual(
      locs,
      canonicalRoutes.map((route) => new URL(route, site).toString()),
    );
    assert.equal(locs.some((loc) => loc.includes("?") || loc.includes("#") || loc.endsWith("/404")), false);
  });

  it("shares canonical and favicon metadata through the Astro layout", async () => {
    const layout = await readFile(join(process.cwd(), "src/layouts/SiteLayout.astro"), "utf8");
    assert.match(layout, /rel="canonical" href=\{canonicalUrl\.toString\(\)\}/);
    assert.match(layout, /href=\{sitePath\("\/prototype-36\/assets\/36-favicon\.svg"\)\}/);
    const icon = await readFile(join(process.cwd(), "public/prototype-36/assets/36-favicon.svg"), "utf8");
    assert.match(icon, /<svg/);
  });

  it("marks the 404 page noindex and excludes it from the sitemap", async () => {
    const source = await readFile(join(process.cwd(), "src/pages/404.astro"), "utf8");
    assert.match(source, /robots="noindex, follow"/);
    assert.equal(canonicalRoutes.includes("/404"), false);
  });
});
