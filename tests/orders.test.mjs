import assert from "node:assert/strict";
import test from "node:test";
import { fixture } from "./fixture.mjs";

const editorHeaders = { "oai-authenticated-user-email": "editor@example.com" };
const beads = Array.from({ length: 16 }, (_, index) => index % 2 ? 4 : 0);

function orderPayload(overrides = {}) {
  return {
    requestId: crypto.randomUUID(),
    title: "紫韵日常", wristSize: 16, beads, parts: [6, 11], partPositions: [0, 8],
    cord: 0, giftIndex: 2, blessing: { enabled: true, text: "愿你被温柔以待" },
    address: { name: "林晓雨", phone: "13800002686", detail: "上海市徐汇区漕溪北路88号" },
    note: "吊坠靠近扣头放置", ...overrides,
  };
}

test("顾客提交订单写入 D1，价格与明细由服务端按商品库计算", async () => {
  const f = fixture();
  try {
    const ordersRoute = f.load("app/api/orders/route");
    const { buildOrderDesign } = f.load("db/orders");
    const payload = orderPayload();
    const response = await ordersRoute.POST(f.request("/api/orders", payload));
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.match(result.orderNo, /^[a-hjkmnp-z2-9]{6}$/);
    assert.equal(result.shortCode, result.orderNo);
    const input = { title: payload.title, wristSize: payload.wristSize, beads: payload.beads, parts: payload.parts, partPositions: payload.partPositions, cord: payload.cord, giftIndex: payload.giftIndex, blessing: payload.blessing, note: payload.note, couponIndex: -1 };
    const expected = buildOrderDesign(f.content, input);
    assert.equal(result.total, expected.total);
    assert(expected.total > 0);
    assert(expected.items.length >= 3);
    assert.equal(expected.giftPrice, f.content.checkout.gifts[2].price);
  } finally { f.close(); }
});

test("严格拒绝未知商品、超限数量、非整数、无效位置与优惠", async () => {
  const f = fixture();
  try {
    const route = f.load("app/api/orders/route");
    assert.equal(f.catalog.couponMinimum(f.content, 1), 199);
    assert.equal(f.catalog.couponDiscount(f.content, 1, 198), 0);
    assert.equal(f.catalog.couponDiscount(f.content, 1, 199), 30);
    for (const overrides of [
      { beads: [999] }, { beads: [0, "4"] }, { beads: Array(61).fill(0) }, { parts: [999] },
      { parts: [6], partPositions: [] }, { partPositions: [0, 99] }, { cord: 999 }, { giftIndex: -1 },
      { couponIndex: 999 }, { couponIndex: "0" }, { requestId: "" }, { wristSize: "16" },
      { beads: [0], parts: [], partPositions: [], couponIndex: 1 },
      { address: { name: "林", phone: "138000026860", detail: "地址" } },
    ]) assert.equal((await route.POST(f.request("/api/orders", orderPayload(overrides)))).status, 400, JSON.stringify(overrides));
  } finally { f.close(); }
});

test("持久幂等重试返回相同订单，内容变化409，公开快照不泄漏个人资料", async () => {
  const f = fixture();
  try {
    const route = f.load("app/api/orders/route");
    const lookup = f.load("app/api/orders/[orderNo]/route");
    const payload = orderPayload({ couponIndex: 0, birthDate: "1990-01-01", cultureEnabled: true, title: "手机号13800002686" });
    payload.catalogVersion = await f.catalog.catalogVersion(f.content);
    assert.equal((await route.POST(f.request("/api/orders", { ...payload, requestId: crypto.randomUUID(), catalogVersion: "stale" }))).status, 409);
    const responses = await Promise.all([route.POST(f.request("/api/orders", payload)), route.POST(f.request("/api/orders", payload))]);
    const first = await responses[0].json(), second = await responses[1].json();
    assert.equal(responses[0].status, 200); assert.equal(responses[1].status, 200);
    assert.equal(first.orderNo, second.orderNo);
    assert.equal((await f.load("db/orders").listOrders()).length, 1);
    assert.equal((await route.POST(f.request("/api/orders", { ...payload, note: "不同请求" }))).status, 409);
    const response = await lookup.GET(new Request(`https://site.example/api/orders/${first.orderNo}`), { params: Promise.resolve({ orderNo: first.orderNo }) });
    const publicView = await response.json();
    assert.equal(publicView.status, "submitted"); assert.equal(publicView.paymentStatus, "not_integrated");
    assert.equal(publicView.total, first.total); assert.equal(publicView.design.discount, 20);
    assert.equal(publicView.items.length, first.items.length); assert.equal(publicView.statusUpdatedAt, first.statusUpdatedAt);
    assert.doesNotMatch(JSON.stringify(publicView), /13800002686|上海|林晓雨|blessing|note|birthDate|1990-01-01/);
    assert.doesNotMatch(JSON.stringify(await f.load("db/orders").getOrder(first.orderNo)), /birthDate|1990-01-01|cultureEnabled/);
    const changedCatalog = structuredClone(f.content); changedCatalog.diy.beads[0].price = 99;
    await f.load("db/content").writeSiteContent(changedCatalog, "editor@example.com");
    const retry = await (await route.POST(f.request("/api/orders", payload))).json();
    assert.equal(retry.orderNo, first.orderNo); assert.equal(retry.total, first.total);
    for (let i = 0; i < 29; i++) assert.equal((await lookup.GET(new Request("https://site.example/api/orders/x"), { params: Promise.resolve({ orderNo: "x" }) })).status, 400);
    assert.equal((await lookup.GET(new Request("https://site.example/api/orders/x"), { params: Promise.resolve({ orderNo: "x" }) })).status, 429);
  } finally { f.close(); }
});

test("下单接口校验设计、收货信息、手围与同源", async () => {
  const f = fixture();
  try {
    const ordersRoute = f.load("app/api/orders/route");
    assert.equal((await ordersRoute.POST(f.request("/api/orders", orderPayload({ beads: [] })))).status, 400);
    assert.equal((await ordersRoute.POST(f.request("/api/orders", orderPayload({ address: { name: "林", phone: "123", detail: "地址" } })))).status, 400);
    assert.equal((await ordersRoute.POST(f.request("/api/orders", orderPayload({ wristSize: 99 })))).status, 400);
    const crossSite = await ordersRoute.POST(new Request("https://site.example/api/orders", { method: "POST", headers: { "Content-Type": "application/json", Origin: "https://evil.example" }, body: JSON.stringify(orderPayload()) }));
    assert.equal(crossSite.status, 403);
  } finally { f.close(); }
});

test("订单管理接口需编辑身份，可列表并流转状态", async () => {
  const f = fixture();
  try {
    const ordersRoute = f.load("app/api/orders/route");
    const listRoute = f.load("app/api/admin/orders/route");
    const patchRoute = f.load("app/api/admin/orders/[id]/route");
    const patch = (id, status, headers = editorHeaders, origin = f.platform) =>
      patchRoute.PATCH(new Request(`${f.platform}/api/admin/orders/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json", Origin: origin, ...headers }, body: JSON.stringify({ status }) }), { params: Promise.resolve({ id }) });

    assert.equal((await listRoute.GET(new Request("https://site.example/api/admin/orders"))).status, 401);

    const { orderNo: id } = await (await ordersRoute.POST(f.request("/api/orders", orderPayload()))).json();

    const listResponse = await listRoute.GET(new Request(`${f.platform}/api/admin/orders`, { headers: editorHeaders }));
    assert.equal(listResponse.status, 200);
    const { orders } = await listResponse.json();
    assert.equal(orders.length, 1);
    assert.equal(orders[0].id, id);
    assert.equal(orders[0].status, "submitted");
    assert.equal(orders[0].design.note, "吊坠靠近扣头放置");
    assert.equal(orders[0].design.blessing.text, "愿你被温柔以待");

    assert.equal((await patch(id, "making", {})).status, 401);
    assert.equal((await patch(id, "making", editorHeaders, "https://evil.example")).status, 403);
    assert.equal((await patch(id, "bogus")).status, 400);
    assert.equal((await patch("JY00000000000000", "making")).status, 404);

    const ok = await patch(id, "making");
    assert.equal(ok.status, 200);
    const { order } = await ok.json();
    assert.equal(order.status, "making");
    assert.equal(order.updatedBy, "editor@example.com");

    const after = await (await listRoute.GET(new Request(`${f.platform}/api/admin/orders`, { headers: editorHeaders }))).json();
    assert.equal(after.orders[0].status, "making");
  } finally { f.close(); }
});

test("旧格式订单可凭后 6 位查询，后缀歧义被拒绝", async () => {
  const f = fixture();
  try {
    const orders = f.load("db/orders");
    const lookup = f.load("app/api/orders/[orderNo]/route");
    const base = { createdAt: Date.now(), customerName: "林晓雨", customerPhone: "13800002686", address: "上海市徐汇区漕溪北路88号", design: { title: "紫韵日常", wristSize: 16, beads: [0], parts: [], partPositions: [], cord: 0, giftIndex: 2, giftName: "礼盒", giftPrice: 10, blessing: { enabled: false, text: "" }, note: "", items: [], productTotal: 10, discount: 0, couponName: "", total: 20 }, total: 20, status: "submitted", statusUpdatedAt: Date.now(), updatedBy: "顾客下单" };
    await orders.createOrder({ ...base, id: "JY20260101" + "a".repeat(26) + "abcdef" }, "req-legacy-a", "hash-a");
    await orders.createOrder({ ...base, id: "JY20260102" + "b".repeat(26) + "abcdef" }, "req-legacy-b", "hash-b");
    const ambiguous = await lookup.GET(new Request("https://site.example/api/orders/abcdef"), { params: Promise.resolve({ orderNo: "abcdef" }) });
    assert.equal(ambiguous.status, 400);
    assert.match((await ambiguous.json()).error, /多个订单/);
    const legacy = "JY20260103" + "c".repeat(26) + "9f8e7d";
    await orders.createOrder({ ...base, id: legacy }, "req-legacy-c", "hash-c");
    const bySuffix = await lookup.GET(new Request("https://site.example/api/orders/9f8e7d"), { params: Promise.resolve({ orderNo: "9f8e7d" }) });
    assert.equal(bySuffix.status, 200);
    const view = await bySuffix.json();
    assert.equal(view.orderNo, legacy);
    assert.equal(view.shortCode, "9f8e7d");
    const byFull = await lookup.GET(new Request(`https://site.example/api/orders/${legacy}`), { params: Promise.resolve({ orderNo: legacy }) });
    assert.equal(byFull.status, 200);
  } finally { f.close(); }
});
