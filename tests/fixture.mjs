import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { DatabaseSync } from "node:sqlite";
import vm from "node:vm";
import path from "node:path";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const root = path.resolve(new URL("..", import.meta.url).pathname);

export function fixture() {
  const sqlite = new DatabaseSync(":memory:");
  const db = { prepare(sql) {
    const statement = sqlite.prepare(sql);
    let values = [];
    return { bind(...next) { values = next; return this; }, async first() { return statement.get(...values) || null; }, async run() { return statement.run(...values); }, async all() { return { results: statement.all(...values) }; } };
  } };
  const env = { DB: db, ADMIN_EMAILS: "editor@example.com", ADMIN_PASSWORD: "fixture-admin-pass" };
  const cache = new Map();
  const upstream = { calls: [], response: null, status: 200 };
  const fetcher = async (url, options) => {
    upstream.calls.push({ url, body: JSON.parse(options.body), authenticated: options.headers.Authorization === "Bearer fixture-key" });
    return new Response(upstream.status === 200 ? JSON.stringify({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify(upstream.response) } }] }) : "provider error", { status: upstream.status, headers: { "Content-Type": "application/json" } });
  };
  function load(relative) {
    let file = path.resolve(root, relative);
    if (!existsSync(file)) file += ".ts";
    if (cache.has(file)) return cache.get(file).exports;
    if(file.endsWith(".json"))return JSON.parse(readFileSync(file,"utf8"));
    const mod = { exports: {} }; cache.set(file, mod);
    const localRequire = name => name === "cloudflare:workers" ? { env } : name.startsWith("@/") ? load(name.slice(2)) : name.startsWith(".") ? load(path.relative(root, path.resolve(path.dirname(file), name))) : require(name);
    const code = ts.transpileModule(readFileSync(file, "utf8"), { compilerOptions: { esModuleInterop:true, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2023 } }).outputText;
    vm.runInNewContext(code, { module: mod, exports: mod.exports, require: localRequire, URL, Request, Response, AbortController, TextEncoder, structuredClone, crypto: globalThis.crypto, process: { env: {} }, setTimeout, clearTimeout, fetch: fetcher }, { filename: file });
    return mod.exports;
  }
  const config = load("lib/ai-types").DEFAULT_MODEL_CONFIG;
  const catalog=load("lib/catalog");
  const content = catalog.normalizeSiteContent(load("lib/site-content").DEFAULT_CONTENT);
  const settings = load("app/api/admin/model/route");
  const generate = load("app/api/ai/generate/route");
  const connectionTest = load("app/api/admin/model/test/route");
  const provider = load("lib/deepseek");
  const preferences = { energies: ["好运"], style: "温柔浪漫", color: "#8846ac", wristSize: 17 };
  const plan = { title: "紫韵日常", explanation: "紫色与透明珠交替，适合日常佩戴。", tags: ["温柔"], beads: Array.from({ length: 16 }, (_, index) => index % 2 ? 4 : 0), parts: [6, 11], partPositions: [0, 8], cord: 0, beadReasons:[{beadId:0,reason:"紫色通透主珠呼应浪漫风格，寓意内在平衡。"},{beadId:4,reason:"清透白色辅珠调和紫色层次，适合日常搭配。"}] };
  upstream.response = plan;
  // The hosting platform injects the editor identity header; admin requests
  // that rely on it must target a platform host (mirrors lib/admin-auth.ts).
  const platform = "https://jingyu-crystal-mobile.cairui1022.chatgpt.site";
  const request = (pathname, payload, headers = {}) => new Request(`https://site.example${pathname}`, { method: "POST", headers: { "Content-Type": "application/json", Origin: "https://site.example", ...headers }, body: JSON.stringify(payload) });
  const platformRequest = (pathname, payload, headers = {}) => new Request(`${platform}${pathname}`, { method: "POST", headers: { "Content-Type": "application/json", Origin: platform, ...headers }, body: JSON.stringify(payload) });
  async function save(overrides = {}) {
    return settings.PUT(new Request(`${platform}/api/admin/model`, { method: "PUT", headers: { "Content-Type": "application/json", Origin: platform, "oai-authenticated-user-email": "editor@example.com" }, body: JSON.stringify({ ...config, enabled: true, apiKey: "fixture-key", ...overrides }) }));
  }
  return { env, upstream, config, content, catalog, load, settings, generate, connectionTest, provider, preferences, plan, request, platformRequest, platform, save, close: () => sqlite.close() };
}

