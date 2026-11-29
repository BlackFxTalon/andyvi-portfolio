import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, it } from "node:test";
import { cases } from "../../src/data/cases.ts";
import { caseSlugs } from "../../src/data/case-slugs.ts";

async function astroFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  return (await Promise.all(entries.map((entry) => {
    const path = join(dir, entry.name);
    return entry.isDirectory() ? astroFiles(path) : Promise.resolve(path.endsWith(".astro") ? [path] : []);
  }))).flat();
}

describe("Astro integration", () => {
  it("uses components rather than injected prototype documents", async () => {
    const files = await astroFiles("src");
    assert.ok(files.length > 20);
    for (const file of files) {
      const source = await readFile(file, "utf8");
      assert.doesNotMatch(source, /set:html|\?raw|prototypePage\s*\(/, file);
    }
  });

  it("keeps all case pages and the redirect alias accounted for", () => {
    assert.equal(cases.length, 13);
    assert.equal(new Set(cases.map(({ slug }) => slug)).size, cases.length);
    assert.deepEqual(caseSlugs.filter((slug) => slug !== "autoapp").sort(), cases.map(({ slug }) => slug).sort());
    assert.ok(caseSlugs.includes("autoapp"));
  });
});
