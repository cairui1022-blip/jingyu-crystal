import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = file => readFileSync(new URL(`../app/${file}`, import.meta.url), "utf8");
const files = ["globals.css", "h5.css", "atelier.css", "admin/admin.css", "admin/admin-login.css"];
const rules = css => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({ selector: selector.trim(), body }));

test("shared button tokens match banner two and exist in the root layout stylesheet", () => {
  const css = read("globals.css");
  assert.match(css, /--button-primary:\s*#68503b;/);
  assert.match(css, /--button-hover:\s*#51402f;/);
  assert.match(css, /--button-text:\s*#fffaf2;/);
  assert.match(read("layout.tsx"), /import "\.\/globals\.css"/);
  assert.match(read("admin/page.tsx"), /import "\.\/admin\.css"/);
  const page = read("page.tsx");
  assert.ok(page.indexOf('import "./h5.css"') < page.indexOf('import "./atelier.css"'));
  for (const file of files) {
    if (file !== "globals.css") assert.doesNotMatch(read(file), /--button-(?:primary|hover|text)\s*:/);
  }
});

test("interactive UI rules contain no purple literals, including inactive and focus states", () => {
  for (const file of files) {
    for (const { selector, body } of rules(read(file))) {
      // Material hit targets and their rendered selection overlays remain unchanged.
      if (/stage-bead|stage-part|empty-cord|mini-cord|mini-stage/.test(selector)) continue;
      if (!/button|primary|outline|switch|checkbox|radio|toast|gift-option|payment-methods|energy-grid i|color-picker|selected-color|coupon-claim|story-download|flow-btn|sheet-mini-btn|sheet-add-btn|import-confirm|import-pick-btn|model-save|model-test|order-row|admin-sidebar|admin-login|accent-color|:focus/.test(selector + body)) continue;
      for (const match of body.matchAll(/#[\da-f]{6}(?:[\da-f]{2})?\b|rgba?\([^)]*\)/gi)) {
        const [r, g, b] = match[0].startsWith("#")
          ? match[0].slice(1, 7).match(/../g).map(value => parseInt(value, 16))
          : match[0].match(/[\d.]+/g).slice(0, 3).map(Number);
        assert.ok(!(b > g && r > g && b - g >= 3 && Math.max(r, b) - g >= 6), `${file}: ${selector} contains purple ${match[0]}`);
      }
    }
  }
});

test("primary, outline, toast and dialog controls explicitly use warm tokens", () => {
  const global = rules(read("globals.css"));
  const primary = global.find(rule => rule.selector === ".primary").body;
  assert.match(primary, /background:\s*var\(--button-primary\)/);
  assert.match(primary, /color:\s*var\(--button-text\)/);
  const outline = global.find(rule => rule.selector === ".outline").body;
  assert.match(outline, /background:\s*var\(--button-text\)/);
  assert.match(outline, /border:.*var\(--button-primary\)/);
  const toast = global.find(rule => rule.selector === ".global-toast").body;
  assert.match(toast, /background:\s*var\(--button-primary\)/);
  assert.match(toast, /color:\s*var\(--button-text\)/);
  assert.match(read("atelier.css"), /\.phone-frame \.outline, \.h5-dialog-panel \.outline/);
  assert.match(read("atelier.css"), /\.h5-dialog-panel input\[type=checkbox\].*accent-color: var\(--button-primary\)/);
  assert.match(read("h5.css"), /\.blessing \.switch\.on::before\s*\{ background: var\(--button-primary\)/);
  assert.match(read("admin/admin.css"), /\.import-preview>footer button:not\(\.import-confirm\)/);
  for (const selector of [".panel-head .save", ".model-save", ".import-confirm", ".flow-btn.current"]) {
    const rule = rules(read("admin/admin.css")).find(rule => rule.selector === selector);
    assert.match(rule.body, /background:\s*var\(--button-primary\)/);
    assert.match(rule.body, /color:\s*var\(--button-text\)/);
  }
  const login = rules(read("admin/admin-login.css")).find(rule => rule.selector === ".admin-login-submit");
  assert.match(login.body, /background:\s*var\(--button-primary\)/);
  assert.match(login.body, /color:\s*var\(--button-text\)/);
});

test("material colors and preview geometry are not globally recolored", () => {
  const preview = read("bracelet-preview.css");
  assert.match(preview, /border:1\.5px solid #d3c5d8/);
  assert.match(preview, /background:rgba\(114,86,125,\.07\)/);
  assert.match(read("globals.css"), /\.empty-cord[^{}]*\{[^{}]*rgba\(188,151,204,\.52\)/);
  for (const file of files) {
    assert.doesNotMatch(read(file), /(?:hue-rotate|sepia)\(/);
  }
});
