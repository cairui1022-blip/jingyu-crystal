import assert from "node:assert/strict";
import test from "node:test";
import { fixture } from "./fixture.mjs";

const PASSWORD = "fixture-admin-pass";

function post(pathname, body, headers = {}) {
  return new Request(`https://site.example${pathname}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://site.example", ...headers },
    body: JSON.stringify(body),
  });
}

test("password gate: login issues a signed cookie that unlocks admin APIs", async t => {
  const f = fixture();
  t.after(() => f.close());
  const login = f.load("app/api/admin/login/route");
  const logout = f.load("app/api/admin/logout/route");
  const orders = f.load("app/api/admin/orders/route");

  const bad = await login.POST(post("/api/admin/login", { password: "wrong-pass" }));
  assert.equal(bad.status, 401);

  const locked = await orders.GET(new Request("https://site.example/api/admin/orders"));
  assert.equal(locked.status, 401);

  const ok = await login.POST(post("/api/admin/login", { password: PASSWORD }));
  assert.equal(ok.status, 200);
  const setCookie = ok.headers.get("set-cookie") || "";
  assert.match(setCookie, /jy_admin=/);
  assert.match(setCookie, /HttpOnly/);
  const cookie = setCookie.split(";")[0];

  const unlocked = await orders.GET(new Request("https://site.example/api/admin/orders", { headers: { cookie } }));
  assert.equal(unlocked.status, 200);
  const data = await unlocked.json();
  assert.ok(Array.isArray(data.orders));

  const tampered = await orders.GET(new Request("https://site.example/api/admin/orders", { headers: { cookie: `${cookie.slice(0, -3)}zzz` } }));
  assert.equal(tampered.status, 401);

  const out = await logout.POST(new Request("https://site.example/api/admin/logout", { method: "POST" }));
  assert.equal(out.status, 200);
  assert.match(out.headers.get("set-cookie") || "", /Max-Age=0/);
});

test("forged platform identity header is rejected on worker hosts but honored on platform hosts", async t => {
  const f = fixture();
  t.after(() => f.close());
  const orders = f.load("app/api/admin/orders/route");
  const platform = "https://jingyu-crystal-mobile.cairui1022.chatgpt.site";

  // Worker host: the header is client-controlled and must not unlock admin.
  const forged = await orders.GET(new Request("https://site.example/api/admin/orders", { headers: { "oai-authenticated-user-email": "editor@example.com" } }));
  assert.equal(forged.status, 401);

  // Cloudflare Access (edge-injected) is still trusted on worker hosts.
  const access = await orders.GET(new Request("https://site.example/api/admin/orders", { headers: { "cf-access-authenticated-user-email": "editor@example.com" } }));
  assert.equal(access.status, 200);

  // Platform host: the platform injects the header, so the editor is honored.
  const platformOk = await orders.GET(new Request(`${platform}/api/admin/orders`, { headers: { "oai-authenticated-user-email": "editor@example.com" } }));
  assert.equal(platformOk.status, 200);

  // Platform host with an email outside the ADMIN_EMAILS allowlist.
  const platformDenied = await orders.GET(new Request(`${platform}/api/admin/orders`, { headers: { "oai-authenticated-user-email": "viewer@example.com" } }));
  assert.equal(platformDenied.status, 401);
});

test("admin login is rate limited per client IP", async t => {
  const f = fixture();
  t.after(() => f.close());
  const login = f.load("app/api/admin/login/route");
  const attempt = () => login.POST(post("/api/admin/login", { password: "wrong-pass" }, { "cf-connecting-ip": "203.0.113.7" }));
  for (let i = 0; i < 10; i += 1) assert.equal((await attempt()).status, 401);
  assert.equal((await attempt()).status, 429);
  // A different IP is not affected by the blocked bucket.
  assert.equal((await login.POST(post("/api/admin/login", { password: "wrong-pass" }, { "cf-connecting-ip": "203.0.113.8" }))).status, 401);
});

test("session token sign/verify roundtrip and tamper rejection", async t => {
  const f = fixture();
  t.after(() => f.close());
  const session = f.load("lib/admin-session");

  const token = await session.createSessionToken();
  assert.ok(token && token.includes("."), "token should be issued");
  assert.equal(await session.verifySessionToken(token), true);

  const [expires, signature] = token.split(".");
  assert.equal(await session.verifySessionToken(`1.${signature}`), false, "expired token rejected");
  assert.equal(await session.verifySessionToken(`${expires}.deadbeef`), false, "bad signature rejected");
  assert.equal(await session.verifySessionToken(null), false);

  assert.equal(await session.checkAdminPassword(PASSWORD), true);
  assert.equal(await session.checkAdminPassword("wrong-pass"), false);
  assert.equal(await session.checkAdminPassword(""), false);
});
