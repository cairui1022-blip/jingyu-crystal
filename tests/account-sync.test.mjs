import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import { fixture } from "./fixture.mjs";

const require = createRequire(import.meta.url);
const ts = require("typescript");
function hookFixture(pending = null) {
  const fixtureData = fixture();
  const empty = { works: [], addresses: [], index: 0, profile: { birthDate: "", cultureEnabled: false }, coupons: [] };
  const account = { user: { id: "user-1", username: "alice" }, data: empty, version: 0, orders: [], storage: "cloud" };
  const storage = new Map(pending ? [["account.user-1.pending", pending]] : []);
  const states = [], refs = [], effects = [], oldDeps = [];
  let index = 0, currentData = empty, result;
  const calls = [];
  let responder = async () => Response.json({ version: 1 });
  const react = {
    useState(initial) { const i = index++; if (!(i in states)) states[i] = typeof initial === "function" ? initial() : initial; return [states[i], next => { states[i] = typeof next === "function" ? next(states[i]) : next; }]; },
    useRef(initial) { const i = index++; return refs[i] ??= { current: initial }; },
    useEffect(callback, deps) { const i = index++; if (!oldDeps[i] || deps.some((value, j) => value !== oldDeps[i][j])) { effects.push(callback); oldDeps[i] = deps; } },
    useEffectEvent(callback) { return callback; },
  };
  const mod = { exports: {} };
  const code = ts.transpileModule(readFileSync(new URL("../app/account-access.tsx", import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2023, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  vm.runInNewContext(code, { module: mod, exports: mod.exports, require: name => name === "react" ? react : name === "./h5-dialog" ? {} : name === "@/lib/h5-storage" ? { loadJSON: (key, valid) => valid(storage.get(key)) ? structuredClone(storage.get(key)) : null, saveJSON: (key, value) => storage.set(key, structuredClone(value)) } : name === "@/lib/account-types" ? fixtureData.load("lib/account-types") : require(name), window: { confirm: () => true, setTimeout: () => 1, clearTimeout: () => {} }, fetch: async (url, options) => { calls.push({ url, options }); return responder(url, options); }, AbortSignal, Response, console });
  const render = () => { index = 0; result = mod.exports.useAccountSync(account, currentData, next => { currentData = next; }); while (effects.length) effects.shift()(); return result; };
  render();
  return { account, storage, calls, render, update: next => { currentData = next; return render(); }, respond: next => { responder = next; }, data: () => currentData, close: fixtureData.close };
}

test("account sync preserves pending cache until explicit restore or discard", async () => {
  const pending = { version: 0, data: { works: [], addresses: [], index: 0, profile: { birthDate: "2000-01-01", cultureEnabled: false }, coupons: [] } };
  const f = hookFixture(pending);
  try {
    let sync = f.render();
    assert.equal(sync.recovery.data.profile.birthDate, "2000-01-01");
    sync = f.update({ ...f.account.data, coupons: [1] });
    assert.equal(await sync.flush(), false);
    assert.equal(f.calls.length, 0);
    assert.equal(f.storage.get("account.user-1.recovery").data.profile.birthDate, "2000-01-01");
    sync.recover(); sync = f.render();
    assert.equal(f.data().profile.birthDate, "2000-01-01");
    assert.equal(await sync.flush(), true);
    assert.equal(f.calls.length, 1);
    assert.equal(JSON.parse(f.calls[0].options.body).expectedUserId, "user-1");
    assert.equal(f.storage.get("account.user-1.recovery"), null);
  } finally { f.close(); }
});

test("account reload waits for in-flight save and mismatch never overwrites latest", async () => {
  const f = hookFixture();
  try {
    let finish;
    f.respond((url) => url.endsWith("/data") ? new Promise(resolve => { finish = resolve; }) : Promise.resolve(Response.json({ ...f.account, version: 2, data: { ...f.account.data, coupons: [2] } })));
    const sync = f.update({ ...f.account.data, coupons: [1] });
    const saving = sync.flush();
    const loading = sync.reload();
    await Promise.resolve();
    assert.equal(f.calls.length, 1);
    finish(Response.json({ version: 1 }));
    await saving; await loading;
    let latest = f.render();
    assert.equal(f.calls.length, 2);
    assert.equal(f.data().coupons.join(), "2");
    latest.recover(); latest = f.render();
    assert.match(latest.error, /缓存版本与账号不一致/);
    assert.equal(await latest.flush(), false);
    assert.equal(f.calls.length, 2);
    latest.discardRecovery(); latest = f.render();
    assert.equal(latest.recovery, null);
    assert.equal(f.storage.get("account.user-1.recovery"), null);
  } finally { f.close(); }
});

test("account 409 blocks auto-overwrite and leaves edits recoverable", async () => {
  const f = hookFixture();
  try {
    f.respond(async () => Response.json({ error: "Conflict" }, { status: 409 }));
    let sync = f.update({ ...f.account.data, coupons: [1] });
    assert.equal(await sync.flush(), false);
    sync = f.render();
    assert.equal(sync.conflict, true);
    assert.equal(f.storage.get("account.user-1.pending").data.coupons.join(), "1");
    assert.equal(await sync.flush(), false);
    assert.equal(f.calls.length, 1);
  } finally { f.close(); }
});
