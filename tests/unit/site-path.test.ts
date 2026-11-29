import assert from "node:assert/strict";
import { test } from "node:test";
import { sitePath } from "../../src/utils/site-path.ts";

test("prefixes only site-relative routes and assets", () => {
  assert.equal(sitePath("/", "/"), "/");
  assert.equal(sitePath("/", "/andyvi-portfolio"), "/andyvi-portfolio/");
  assert.equal(sitePath("/works?q=case#top", "/andyvi-portfolio/"), "/andyvi-portfolio/works?q=case#top");
  for (const path of ["#top", "https://andyvi.ru", "//example.org", "mailto:hi@example.org", "data:image/svg+xml,example"]) {
    assert.equal(sitePath(path, "/andyvi-portfolio/"), path);
  }
});
