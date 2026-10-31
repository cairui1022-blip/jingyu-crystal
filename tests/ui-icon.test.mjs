import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import test from "node:test";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const mod = { exports: {} };
const source = readFileSync(new URL("../app/ui-icon.tsx", import.meta.url), "utf8");
vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2023, jsx: ts.JsxEmit.ReactJSX } }).outputText, { module: mod, exports: mod.exports, require });
const { builtinIcon, UiIcon } = mod.exports;

test("UI icons share accessible SVG geometry without replacing product or custom images", () => {
  assert.equal(builtinIcon("/assets/uploaded/01-home/19-bottom-nav-1.png"), "home");
  assert.equal(builtinIcon("/assets/icons/04-checkout/02-address-pin.png"), "pin");
  assert.equal(builtinIcon("/api/media/custom/02-address-pin.png"), undefined);
  assert.equal(builtinIcon("/assets/uploaded/04-diy/01-amethyst.png"), undefined);
  assert.equal(builtinIcon("/assets/uploaded/01-home/12-hot-product-1.png"), undefined);
  for (const name of ["home", "crystal", "sparkle", "user", "dice", "close", "check"]) {
    const icon = UiIcon({ name });
    assert.equal(icon.type, "svg");
    assert.equal(icon.props.viewBox, "0 0 24 24");
    assert.equal(icon.props["aria-hidden"], "true");
    assert.equal(icon.props.focusable, "false");
    assert.ok(icon.props.children.props.d);
  }
});

test("login form no longer displays the removed account-space paragraph", () => {
  const form = readFileSync(new URL("../app/account-access.tsx", import.meta.url), "utf8");
  assert.ok(!form.includes("登录后可在不同设备读取你的作品与资料。账号与本机访客空间独立，不迁移本机数据。"));
});

test("home actions and navigation have distinct semantic icons", () => {
  const files=["07-feature-icon-1","08-feature-icon-2","09-feature-icon-3","11-feature-icon-5","19-bottom-nav-1","20-bottom-nav-2","21-bottom-nav-3","23-bottom-nav-5"];
  const names=files.map(file=>builtinIcon(`/assets/uploaded/01-home/${file}.png`));
  assert.equal(new Set(names).size,names.length);
  const page=readFileSync(new URL("../app/page.tsx",import.meta.url),"utf8");
  assert.ok(page.includes('"桃花":"heart","情绪疗愈":"leaf"'));
  assert.notEqual(UiIcon({name:"heart"}).props.children.props.d,UiIcon({name:"leaf"}).props.children.props.d);
});
