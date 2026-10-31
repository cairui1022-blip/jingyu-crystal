import test from "node:test";
import assert from "node:assert/strict";
import { fixture } from "./fixture.mjs";

function setup() {
  const f = fixture();
  const account = f.load("app/api/account/route");
  const register = f.load("app/api/account/register/route");
  const login = f.load("app/api/account/login/route");
  const logout = f.load("app/api/account/logout/route");
  const data = f.load("app/api/account/data/route");
  const usersByCookie = new Map();
  const req = (path, payload, cookie, overrides = {}) => new Request(`https://site.example/api/account${path}`, {
    method: path === "" ? "GET" : path === "/data" ? "PUT" : "POST",
    headers: { "Content-Type": "application/json", Origin: "https://site.example", ...(cookie ? { Cookie: cookie } : {}), ...overrides },
    ...(path === "" ? {} : { body: JSON.stringify(path === "/data" && cookie && !Object.hasOwn(payload, "expectedUserId") ? { ...payload, expectedUserId: usersByCookie.get(cookie) } : payload) }),
  });
  const signup = async (username = "Alice_1", password = "valid-password", ip = "1") => {
    const response = await register.POST(req("/register", { username, password }, null, { "cf-connecting-ip": ip }));
    const snapshot = await response.json();
    const cookie = response.headers.get("set-cookie")?.split(";")[0];
    if (cookie) usersByCookie.set(cookie, snapshot.user.id);
    return { response, snapshot, cookie };
  };
  return { ...f, account, register, login, logout, data, req, signup };
}

test("accounts salt passwords, normalize usernames and persist hashed independent sessions", async () => {
  const f = setup();
  try {
    const first = await f.signup();
    const second = await f.signup("bob_1");
    assert.equal(first.response.status, 200);
    assert.equal(first.snapshot.user.username, "alice_1");
    assert.equal(first.snapshot.storage, "cloud");
    assert.match(first.response.headers.get("set-cookie"), /HttpOnly; SameSite=Lax; Max-Age=2592000; Secure/);
    const rows = await f.env.DB.prepare("SELECT * FROM accounts").all();
    assert.notEqual(rows.results[0].salt, rows.results[1].salt);
    assert.notEqual(rows.results[0].password_hash, rows.results[1].password_hash);
    assert.equal(rows.results[0].password_hash.length, 64);
    assert.ok(!JSON.stringify(rows.results).includes("valid-password"));
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode("valid-password"), "PBKDF2", false, ["deriveBits"]);
    const expectedHash = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode(rows.results[0].salt), iterations: 100000 }, key, 256);
    assert.equal(rows.results[0].password_hash, Array.from(new Uint8Array(expectedHash), value => value.toString(16).padStart(2, "0")).join(""));
    const sessions = await f.env.DB.prepare("SELECT * FROM account_sessions").all();
    assert.ok(!JSON.stringify(sessions.results).includes(first.cookie.split("=")[1]));
    const current = await f.account.GET(f.req("", null, first.cookie));
    assert.equal((await current.json()).user.id, first.snapshot.user.id);
    const tamperedCookie = first.cookie.slice(0, -1) + (first.cookie.endsWith("0") ? "1" : "0");
    assert.equal((await (await f.account.GET(f.req("", null, tamperedCookie))).json()).user, null);
    assert.equal((await f.account.GET(f.req("", null, "jingyu_admin=irrelevant"))).status, 200);
    assert.equal((await (await f.account.GET(f.req("", null, "jingyu_admin=irrelevant"))).json()).user, null);
    assert.equal((await f.signup("ALICE_1")).response.status, 400);
    const unknown = await f.login.POST(f.req("/login", { username: "missing", password: "wrong-password" }));
    const wrong = await f.login.POST(f.req("/login", { username: "alice_1", password: "wrong-password" }));
    assert.equal(unknown.status, 401);
    assert.equal(wrong.status, 401);
    assert.equal((await unknown.json()).error, (await wrong.json()).error);
    const logged = await f.login.POST(f.req("/login", { username: "ALICE_1", password: "valid-password" }));
    assert.equal(logged.status, 200);
    assert.equal((await logged.json()).user.id, first.snapshot.user.id);
    assert.equal((await f.logout.POST(f.req("/logout", {}, first.cookie))).status, 200);
    assert.equal((await (await f.account.GET(f.req("", null, first.cookie))).json()).user, null);
    await f.env.DB.prepare("UPDATE account_sessions SET expires_at = 0").run();
    assert.equal((await (await f.account.GET(f.req("", null, second.cookie))).json()).user, null);
  } finally { f.close(); }
});

test("accounts validate complete data, isolate users and CAS competing saves", async () => {
  const f = setup();
  try {
    const alice = await f.signup();
    const bob = await f.signup("bob_1");
    const work = { id: "design-1", updatedAt: Date.now(), title: "My design", wristSize: 16, beads: [0, 4], parts: [1], partPositions: [1], cord: 0, catalog: f.catalog.previewCatalog(f.content) };
    const data = { ...alice.snapshot.data, works: [work], addresses: [{ id: "addr-1", name: "Alice", phone: "13800138000", detail: "Street 1" }], profile: { birthDate: "2000-02-29", birthHour: 23, cultureEnabled: true }, coupons: [0, 1] };
    assert.equal((await f.data.PUT(f.req("/data", { data, version: 0 }))).status, 401);
    const saves = await Promise.all([f.data.PUT(f.req("/data", { data, version: 0 }, alice.cookie)), f.data.PUT(f.req("/data", { data, version: 0 }, alice.cookie))]);
    assert.equal(saves.map(response => response.status).sort().join(), "200,409");
    const current = await (await f.account.GET(f.req("", null, alice.cookie))).json();
    assert.equal(current.version, 1);
    assert.equal(current.data.works[0].catalog.beads[0].title, work.catalog.beads[0].title);
    assert.equal((await (await f.account.GET(f.req("", null, bob.cookie))).json()).data.works.length, 0);
    assert.equal((await f.data.PUT(f.req("/data", { data, version: 0, expectedUserId: alice.snapshot.user.id }, bob.cookie))).status, 409);
    assert.equal((await f.data.PUT(f.req("/data", { data, version: 1, expectedUserId: null }, alice.cookie))).status, 400);
    for (const invalid of [
      { ...data, orders: ["JY20261026" + "0".repeat(32)] },
      { ...data, index: 1 },
      { ...data, works: [{ ...work, catalog: undefined }] },
      { ...data, works: [{ ...work, partPositions: [99] }] },
      { ...data, works: [{ ...work, catalog: { ...work.catalog, beads: { 0: { ...work.catalog.beads[0], renderImage: "javascript:alert(1)" } } } }] },
      { ...data, profile: { birthDate: "2000-02-30", cultureEnabled: true } },
      { ...data, profile: { birthDate: "", birthHour: 24, cultureEnabled: false } },
      { ...data, addresses: [{ id: "a", name: "x", phone: "bad", detail: "x" }] },
      { ...data, coupons: [-1] },
    ]) assert.equal((await f.data.PUT(f.req("/data", { data: invalid, version: 1 }, alice.cookie))).status, 400);
    assert.equal((await f.data.PUT(f.req("/data", { data, version: 1 }, alice.cookie, { Origin: "https://evil.example" }))).status, 403);
    assert.equal((await f.logout.POST(f.req("/logout", {}, alice.cookie, { "sec-fetch-site": "cross-site" }))).status, 403);
    assert.equal((await f.data.PUT(f.req("/data", { data: { ...data, extra: "x".repeat(1024 * 1024) }, version: 1 }, alice.cookie))).status, 413);
  } finally { f.close(); }
});

test("account payload size, credential validation and server rate limits", async () => {
  const f = setup();
  try {
    for (const [username, password] of [["ab", "valid-password"], ["abc 中文", "valid-password"], ["valid", "short"], ["valid", "x".repeat(129)]]) {
      assert.equal((await f.signup(username, password, encodeURIComponent(username))).response.status, 400);
    }
    assert.equal((await f.register.POST(f.req("/register", [], null, { "cf-connecting-ip": "array" }))).status, 400);
    assert.equal((await f.register.POST(f.req("/register", { username: "abc", password: "valid-password", userId: "spoof" }, null, { "cf-connecting-ip": "spoof" }))).status, 400);
    assert.equal((await f.register.POST(f.req("/register", { username: "abc", password: "valid-password" }, null, { "content-length": "5000", "cf-connecting-ip": "size" }))).status, 413);
    const chunked = new Request("https://site.example/api/account/register", { method: "POST", headers: { "Content-Type": "application/json", "cf-connecting-ip": "chunk" }, body: JSON.stringify({ username: "abc", password: "x".repeat(5000) }) });
    assert.equal((await f.register.POST(chunked)).status, 413);
    for (let index = 0; index < 20; index++) assert.equal((await f.login.POST(f.req("/login", { username: `missing${index}`, password: "wrong-password" }, null, { "cf-connecting-ip": "limit" }))).status, 401);
    assert.equal((await f.login.POST(f.req("/login", { username: "next", password: "wrong-password" }, null, { "cf-connecting-ip": "limit" }))).status, 429);
    for (let index = 0; index < 10; index++) assert.equal((await f.login.POST(f.req("/login", { username: "target", password: "wrong-password" }, null, { "cf-connecting-ip": `target-${index}` }))).status, 401);
    assert.equal((await f.login.POST(f.req("/login", { username: "target", password: "wrong-password" }, null, { "cf-connecting-ip": "target-next" }))).status, 429);
    for (let index = 0; index < 5; index++) assert.equal((await f.signup(`throttle${index}`, "valid-password", "register-limit")).response.status, 200);
    assert.equal((await f.signup("throttle-next", "valid-password", "register-limit")).response.status, 429);
  } finally { f.close(); }
});

test("account memory preview only on loopback; missing production binding fails closed", async () => {
  const f = setup();
  try {
    delete f.env.DB;
    assert.equal((await f.account.GET(f.req("", null))).status, 503);
    assert.equal((await f.signup()).response.status, 503);
    const local = (path, payload, cookie) => new Request(`http://localhost:3000/api/account${path}`, { method: path ? "POST" : "GET", headers: { "Content-Type": "application/json", Origin: "http://localhost:3000", ...(cookie ? { Cookie: cookie } : {}) }, ...(path ? { body: JSON.stringify(payload) } : {}) });
    const saved = await f.register.POST(local("/register", { username: "local", password: "local-password" }));
    assert.equal(saved.status, 200);
    assert.equal((await saved.json()).storage, "local-preview");
    assert.ok(!saved.headers.get("set-cookie").includes("Secure"));
    const cookie = saved.headers.get("set-cookie").split(";")[0];
    assert.equal((await (await f.account.GET(local("", null, cookie))).json()).user.username, "local");
  } finally { f.close(); }
});

test("new order owner is server assigned, included in idempotency and enforced on queries", async () => {
  const f = setup();
  try {
    const alice = await f.signup();
    const bob = await f.signup("bob_1");
    const submit = f.load("app/api/orders/route");
    const query = f.load("app/api/orders/[orderNo]/route");
    const orderDb = f.load("db/orders");
    const payload = { requestId: "alice-order-key", beads: [0, 4], parts: [], partPositions: [], wristSize: 16, cord: 0, giftIndex: 0, couponIndex: -1, address: { name: "Alice", phone: "13800138000", detail: "Street 1" }, userId: bob.snapshot.user.id };
    const created = await submit.POST(f.request("/api/orders", payload, { Cookie: alice.cookie }));
    assert.equal(created.status, 200);
    const order = await created.json();
    assert.equal((await orderDb.getOrder(order.orderNo)).userId, alice.snapshot.user.id);
    assert.equal((await submit.POST(f.request("/api/orders", payload, { Cookie: bob.cookie }))).status, 409);
    assert.equal((await submit.POST(f.request("/api/orders", { ...payload, requestId: "switched-account-key", expectedUserId: alice.snapshot.user.id }, { Cookie: bob.cookie }))).status, 409);
    assert.equal((await submit.POST(f.request("/api/orders", { ...payload, requestId: "switched-guest-key", expectedUserId: null }, { Cookie: bob.cookie }))).status, 409);
    const get = cookie => query.GET(new Request(`https://site.example/api/orders/${order.orderNo}`, { headers: cookie ? { Cookie: cookie } : {} }), { params: Promise.resolve({ orderNo: order.orderNo }) });
    assert.equal((await get()).status, 404);
    assert.equal((await get(bob.cookie)).status, 404);
    assert.equal((await get(alice.cookie)).status, 200);
    const admin = await query.GET(new Request(`${f.platform}/api/orders/${order.orderNo}`, { headers: { "oai-authenticated-user-email": "editor@example.com" } }), { params: Promise.resolve({ orderNo: order.orderNo }) });
    assert.equal(admin.status, 200);
    assert.equal((await (await f.account.GET(f.req("", null, alice.cookie))).json()).orders.join(), order.orderNo);
    assert.equal((await (await f.account.GET(f.req("", null, bob.cookie))).json()).orders.length, 0);
    const anonymous = await submit.POST(f.request("/api/orders", { ...payload, requestId: "anonymous-key" }));
    const anonymousOrder = await anonymous.json();
    assert.equal((await orderDb.getOrder(anonymousOrder.orderNo)).userId, null);
    assert.equal((await query.GET(new Request(`https://site.example/api/orders/${anonymousOrder.orderNo}`), { params: Promise.resolve({ orderNo: anonymousOrder.orderNo }) })).status, 200);
    assert.equal((await (await f.account.GET(f.req("", null, alice.cookie))).json()).orders.length, 1);
  } finally { f.close(); }
});
