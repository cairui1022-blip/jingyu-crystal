import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("all UI styles use neutral foregrounds without recoloring materials", () => {
  const files = ["globals.css", "h5.css", "atelier.css", "bracelet-preview.css", "admin/admin.css", "admin/admin-login.css"];
  for (const file of files) {
    const css = readFileSync(new URL(`../app/${file}`, import.meta.url), "utf8");
    for (const match of css.matchAll(/(?<![\w-])color\s*:\s*#([\da-f]{6}|[\da-f]{3})(?![\da-f])/gi)) {
      const hex = match[1].length === 3 ? [...match[1]].map(char => char + char).join("") : match[1];
      const [r, g, b] = hex.match(/../g).map(value => parseInt(value, 16));
      assert.ok(!(b > g && r > g && b - g >= 3 && Math.max(r, b) - g >= 6), `${file} still contains purple foreground ${match[0]}`);
    }
    assert.doesNotMatch(css, /background-clip\s*:\s*text/);
  }
  const css = readFileSync(new URL("../app/bracelet-preview.css", import.meta.url), "utf8");
  assert.match(css, /border:1\.5px solid #d3c5d8/, "cord color is unchanged");
  assert.match(css, /background:rgba\(114,86,125,\.07\)/, "selection surface is unchanged");
});

test("story card canvas uses neutral text colors", () => {
  const source = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
  const story = source.slice(source.indexOf("function StoryCard("), source.indexOf("function StoryCard(") + source.slice(source.indexOf("function StoryCard(")).indexOf("\n}\n") + 3);
  let color;
  let texts = 0;
  for (const match of story.matchAll(/ctx\.fillStyle\s*=\s*"(#[\da-f]{6})"|ctx\.fillText\(/gi)) {
    if (match[1]) { color = match[1]; continue; }
    assert.ok(color, "canvas text must have an explicit color");
    const [r, g, b] = color.slice(1).match(/../g).map(value => parseInt(value, 16));
    assert.ok(!(b > g && r > g && b - g >= 3 && Math.max(r, b) - g >= 6), `purple canvas text ${color}`);
    texts++;
  }
  assert.equal(texts, 4, "all four story text lines are checked");
});
