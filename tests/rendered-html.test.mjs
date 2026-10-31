import assert from "node:assert/strict";
import test from "node:test";

const { default: worker } = await import("../dist/server/index.js");
const bindings = { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } };
const context = { waitUntil() {}, passThroughOnException() {} };

test("renders the crystal customization homepage", async () => {
  const response = await worker.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }), bindings, context);
  assert.equal(response.status, 200);
  const html = await response.text();
  assert.match(html, /晶予｜专属水晶手串定制/);
  assert.match(html, /测一测，获取搭配/);
  assert.match(html, /直接 DIY/);
  assert.match(html, /AI测一测/);
  assert.match(html, /viewport-fit=cover/);
  assert.equal((html.match(/name="viewport"/g) || []).length, 1);
  assert.doesNotMatch(html, /Your site is taking shape/);
  assert.doesNotMatch(html, /page-rail|statusbar/);
  assert.match(html, /<img[^>]*src="\/assets\/(?:uploaded\/01-home\/02-hero-silk-20261027|optimized\/02-hero-silk-20261027-[a-f0-9]+)\.webp"/);
  assert.match(html, /把喜欢的色彩/);
  assert.match(html, /favicon\.png/);
  assert.match(html, /https:\/\/chaoyuan\.icu/);
  const sources=[...html.matchAll(/<img[^>]*src="([^"]+)"/g)].map(match=>match[1]);
  assert.ok(sources.includes("/assets/brand/mark.svg"), "homepage uses the line bracelet brand mark");
  assert.equal((html.match(/class="hot-image"/g)||[]).length,6,"six product previews are served");
  assert.equal((html.match(/white-product-preview/g)||[]).length,6,"home shares the white product renderer");
  assert.ok(!sources.some(src=>/hot-product-/.test(src)),"home does not use independent product photographs");
  assert.match(html, /class="ui-icon/);
  assert.doesNotMatch(html, /19-bottom-nav-1\.png|07-feature-icon-1\.png/);
  assert.match(html, /fetchPriority="high"|fetchpriority="high"/);
});

test("canonical domain redirects keep the page and query", async () => {
  for (const origin of ["http://chaoyuan.icu", "http://www.chaoyuan.icu", "https://www.chaoyuan.icu"]) {
    const response = await worker.fetch(new Request(`${origin}/admin?module=model`), bindings, context);
    assert.equal(response.status, 308);
    assert.equal(response.headers.get("location"), "https://chaoyuan.icu/admin?module=model");
  }
});

test("model settings are protected on hosted origins", async () => {
  for (const path of ["/api/admin/model", "/api/admin/model/test", "/api/admin/orders"]) {
    const response = await worker.fetch(new Request(`https://site.example${path}`, { method: path.endsWith("test") ? "POST" : "GET" }), bindings, context);
    assert.equal(response.status, 401);
  }
});
