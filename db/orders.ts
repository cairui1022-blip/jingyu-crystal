import { accessoryCatalog, couponMinimum, type BeadProduct } from "@/lib/catalog";
import type { AccessoryKind } from "@/lib/product-types";
import type { SiteContent } from "@/app/content";
import { database } from "./content";
import { ORDER_STATUSES, ORDER_STATUS_LABELS, type OrderStatus } from "@/lib/order-status";

export { ORDER_STATUSES, ORDER_STATUS_LABELS };
export type { OrderStatus };
export class OrderConflictError extends Error {}
const KIND_LABELS: Record<AccessoryKind, string> = {
  clasp: "扣头", spacer: "隔珠", pendant: "吊坠", metal: "金属配件", extension: "延长链", package: "包装",
};

export type OrderItem = { name: string; spec: string; price: number; count: number; image?: string };
export type OrderDesign = {
  title: string; wristSize: number; beads: number[]; parts: number[]; partPositions: number[]; cord: number;
  giftIndex: number; giftName: string; giftPrice: number; blessing: { enabled: boolean; text: string };
  note: string; items: OrderItem[]; productTotal: number; discount: number; couponName: string; total: number;
};
export type Order = {
  id: string; createdAt: number; customerName: string; customerPhone: string; address: string;
  userId?: string | null;
  design: OrderDesign; total: number; status: OrderStatus; statusUpdatedAt: number; updatedBy: string;
};
export type OrderInput = {
  title: string; wristSize: number; beads: number[]; parts: number[]; partPositions: number[];
  cord: number; giftIndex: number; blessing: { enabled: boolean; text: string }; note: string; couponIndex: number;
};

type OrderRow = {
  id: string; created_at: number; customer_name: string; customer_phone: string; address: string;
  user_id?: string | null;
  design: string; total: number; status: string; status_updated_at: number; updated_by: string;
};

// Ephemeral fallback so the flow still works without a D1 binding (local preview).
// Production binds D1; Workers isolate memory is not durable.
const memory = new Map<string, Order>();
const memoryRequests = new Map<string, { hash: string; order: Order }>();
const memoryLimits = new Map<string, { window: number; attempts: number }>();

async function ordersDb() {
  const db = await database();
  if (!db) return null;
  await db.prepare(`CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    created_at INTEGER NOT NULL,
    customer_name TEXT NOT NULL,
    customer_phone TEXT NOT NULL,
    address TEXT NOT NULL,
    design TEXT NOT NULL,
    total INTEGER NOT NULL,
    status TEXT NOT NULL,
    status_updated_at INTEGER NOT NULL,
    updated_by TEXT NOT NULL
  )`).run();
  const columns = await db.prepare("PRAGMA table_info(orders)").all<{ name: string }>();
  for (const name of ["request_id", "request_hash", "user_id"]) {
    if (!columns.results.some(column => column.name === name)) {
      try { await db.prepare(`ALTER TABLE orders ADD COLUMN ${name} TEXT`).run(); }
      catch (error) {
        const current = await db.prepare("PRAGMA table_info(orders)").all<{ name: string }>();
        if (!current.results.some(column => column.name === name)) throw error;
      }
    }
  }
  await db.prepare("CREATE UNIQUE INDEX IF NOT EXISTS orders_request_id ON orders(request_id)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS orders_user_id ON orders(user_id)").run();
  return db;
}

function rowToOrder(row: OrderRow): Order {
  let design: OrderDesign;
  try {
    const parsed = JSON.parse(row.design) as Partial<OrderDesign>;
    design = { title: "", wristSize: 16, beads: [], parts: [], partPositions: [], cord: 0, giftIndex: 0, giftName: "", giftPrice: 0, blessing: { enabled: false, text: "" }, note: "", items: [], productTotal: 0, discount: 0, couponName: "", total: row.total, ...parsed };
  } catch { design = { title: "", wristSize: 16, beads: [], parts: [], partPositions: [], cord: 0, giftIndex: 0, giftName: "", giftPrice: 0, blessing: { enabled: false, text: "" }, note: "", items: [], productTotal: 0, discount: 0, couponName: "", total: row.total }; }
  return {
    id: row.id, createdAt: row.created_at, customerName: row.customer_name, customerPhone: row.customer_phone,
    address: row.address, design, total: row.total, userId: row.user_id || null,
    status: (ORDER_STATUSES as readonly string[]).includes(row.status) ? row.status as OrderStatus : "submitted",
    statusUpdatedAt: row.status_updated_at, updatedBy: row.updated_by,
  };
}

// 6-char customer-facing order codes: no 0/O/1/I/l to avoid visual ambiguity.
const ORDER_CODE_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
export const ORDER_CODE_PATTERN = /^[a-hjkmnp-z2-9]{6}$/;

export function generateOrderNo(): string {
  let code = "";
  for (let i = 0; i < 6; i++) code += ORDER_CODE_ALPHABET[crypto.getRandomValues(new Uint32Array(1))[0] % ORDER_CODE_ALPHABET.length];
  return code;
}

async function orderCodeTaken(db: Awaited<ReturnType<typeof database>>, code: string): Promise<boolean> {
  if (!db) return [...memory.values()].some(order => order.id === code || (order.id.length > 6 && order.id.endsWith(code)));
  const row = await db.prepare("SELECT id FROM orders WHERE id = ? OR (length(id) > 6 AND substr(id, -6) = ?) LIMIT 1").bind(code, code).first<{ id: string }>();
  return !!row;
}

export async function uniqueOrderNo(): Promise<string> {
  const db = await ordersDb();
  for (let attempt = 0; attempt < 20; attempt++) {
    const code = generateOrderNo();
    if (!(await orderCodeTaken(db, code))) return code;
  }
  throw new Error("订单号生成失败，请重试");
}

function countById(ids: number[]) {
  const seen = new Map<number, number>();
  for (const id of ids) seen.set(id, (seen.get(id) || 0) + 1);
  return [...seen.entries()].map(([id, count]) => ({ id, count }));
}

// Resolve the client-sent design indices against the authoritative catalog so
// prices/totals are computed server-side and never trusted from the browser.
export function buildOrderDesign(content: SiteContent, input: OrderInput): OrderDesign {
  const beadCatalog = content.diy.beads;
  const accessoryItems = accessoryCatalog(content);
  const validIds = (ids: number[], min: number, max: number, limit: number) => Array.isArray(ids) && ids.length <= limit && ids.every(id => Number.isInteger(id) && id >= min && id <= max);
  if (!validIds(input.beads, 0, beadCatalog.length - 1, 60) || !input.beads.length
    || !validIds(input.parts, 1, accessoryItems.length, 12)
    || !validIds(input.partPositions, 0, input.beads.length - 1, 12) || input.partPositions.length !== input.parts.length
    || !Number.isInteger(input.cord) || !content.diy.cords[input.cord]
    || !Number.isInteger(input.giftIndex) || !content.checkout.gifts[input.giftIndex]
    || !Number.isInteger(input.couponIndex) || input.couponIndex < -1 || input.couponIndex >= content.newcomer.coupons.length) throw new Error("商品、数量或配件位置不正确，请重新选择");
  const beads = input.beads;
  const parts = input.parts;
  const kinds = parts.map(id => accessoryItems[id - 1].kind);
  if (kinds.includes("package") || ["clasp", "pendant", "extension"].some(kind => kinds.filter(value => value === kind).length > 1)) throw new Error("配件配置不正确");
  const price = (value: number | undefined) => {
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || Math.round(value * 100) / 100 !== value) throw new Error("商品价格配置不正确");
    return Math.round(value * 100);
  };
  const items: OrderItem[] = [
    ...countById(beads).map(({ id, count }) => {
      const bead = beadCatalog[id] as BeadProduct;
      return { name: bead.title, spec: bead.size, price: bead.price ?? 0, count, image: bead.image };
    }),
    ...countById(parts).map(({ id, count }) => {
      const part = accessoryItems[id - 1];
      return { name: part.title, spec: KIND_LABELS[part.kind] || "配饰", price: part.price ?? 0, count, image: part.image };
    }),
  ];
  const cord = content.diy.cords[input.cord] ? input.cord : 0;
  const cordItem = content.diy.cords[cord];
  if (cordItem) items.push({ name: cordItem.title, spec: "线材", price: cordItem.price ?? 0, count: 1, image: cordItem.image });
  const productTotal = (beads.reduce((sum, id) => sum + price(beadCatalog[id].price), 0)
    + parts.reduce((sum, id) => sum + price(accessoryItems[id - 1].price), 0)
    + price(cordItem.price)) / 100;
  const gift = content.checkout.gifts[input.giftIndex];
  const giftPrice = price(gift.price) / 100;
  const coupon = input.couponIndex >= 0 ? content.newcomer.coupons[input.couponIndex] : undefined;
  const threshold = couponMinimum(content, input.couponIndex);
  if (coupon && productTotal < threshold) throw new Error(`商品金额未达到优惠门槛 ¥${threshold}`);
  const discount = coupon ? Math.min(price(coupon.price) / 100, productTotal) : 0;
  return {
    title: input.title || "我的专属水晶手串", wristSize: input.wristSize, beads, parts,
    partPositions: input.partPositions, cord, giftIndex: input.giftIndex,
    giftName: gift?.title || "无礼盒", giftPrice, blessing: input.blessing, note: input.note,
    items, productTotal, discount, couponName: discount > 0 ? coupon?.title || "减免券" : "",
    total: Math.round((productTotal + giftPrice - discount) * 100) / 100,
  };
}

export async function createOrder(order: Order, requestId: string, requestHash: string): Promise<Order> {
  const db = await ordersDb();
  if (!db) {
    const existing = memoryRequests.get(requestId);
    if (existing && existing.hash !== requestHash) throw new OrderConflictError("幂等键已用于不同订单");
    if (existing) return memory.get(existing.order.id) || existing.order;
    memory.set(order.id, order); memoryRequests.set(requestId, { hash: requestHash, order }); return order;
  }
  await db.prepare(`INSERT INTO orders (id, created_at, customer_name, customer_phone, address, design, total, status, status_updated_at, updated_by, request_id, request_hash, user_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(request_id) DO NOTHING`)
    .bind(order.id, order.createdAt, order.customerName, order.customerPhone, order.address,
      JSON.stringify(order.design), order.total, order.status, order.statusUpdatedAt, order.updatedBy, requestId, requestHash, order.userId || null).run();
  const row = await db.prepare("SELECT * FROM orders WHERE request_id = ?").bind(requestId).first<OrderRow & { request_hash: string }>();
  if (!row) throw new Error("订单保存失败");
  if (row.request_hash !== requestHash) throw new OrderConflictError("幂等键已用于不同订单");
  return rowToOrder(row);
}

export async function orderForRequest(requestId: string, requestHash: string): Promise<Order | null> {
  const db = await ordersDb();
  if (!db) {
    const existing = memoryRequests.get(requestId);
    if (!existing) return null;
    if (existing.hash !== requestHash) throw new OrderConflictError("幂等键已用于不同订单");
    return memory.get(existing.order.id) || existing.order;
  }
  const row = await db.prepare("SELECT * FROM orders WHERE request_id = ?").bind(requestId).first<OrderRow & { request_hash: string }>();
  if (!row) return null;
  if (row.request_hash !== requestHash) throw new OrderConflictError("幂等键已用于不同订单");
  return rowToOrder(row);
}

export function publicOrder(order: Order) {
  const { wristSize, beads, parts, partPositions, cord, giftIndex, giftName, giftPrice, items, productTotal, discount, couponName } = order.design;
  return {
    orderNo: order.id, shortCode: order.id.length > 6 ? order.id.slice(-6) : order.id, status: order.status, statusUpdatedAt: order.statusUpdatedAt, createdAt: order.createdAt,
    title: "专属水晶手串", total: order.total, itemCount: beads.length, giftName, items,
    design: { wristSize, beads, parts, partPositions, cord, giftIndex, giftName, giftPrice, items, productTotal, discount, couponName, total: order.total },
    paymentStatus: "not_integrated", couponPolicy: "公开优惠，无真实新人资格校验，不核销优惠券",
  };
}

export async function listOrders(limit = 500): Promise<Order[]> {
  const db = await ordersDb();
  if (!db) return [...memory.values()].sort((a, b) => b.createdAt - a.createdAt).slice(0, limit);
  const result = await db.prepare("SELECT * FROM orders ORDER BY created_at DESC LIMIT ?").bind(limit).all<OrderRow>();
  return (result.results || []).map(rowToOrder);
}

export async function getOrder(id: string): Promise<Order | null> {
  const db = await ordersDb();
  if (!db) return memory.get(id) || null;
  const row = await db.prepare("SELECT * FROM orders WHERE id = ?").bind(id).first<OrderRow>();
  return row ? rowToOrder(row) : null;
}

// Exact id first; legacy 42-char ids can also be looked up by their last 6 chars.
export async function getOrderByIdOrCode(idOrCode: string): Promise<{ order: Order | null; ambiguous: boolean }> {
  const exact = await getOrder(idOrCode);
  if (exact) return { order: exact, ambiguous: false };
  if (!ORDER_CODE_PATTERN.test(idOrCode)) return { order: null, ambiguous: false };
  const db = await ordersDb();
  if (!db) {
    const matches = [...memory.values()].filter(order => order.id.length > 6 && order.id.endsWith(idOrCode));
    return { order: matches.length === 1 ? matches[0] : null, ambiguous: matches.length > 1 };
  }
  const result = await db.prepare("SELECT * FROM orders WHERE length(id) > 6 AND substr(id, -6) = ? ORDER BY created_at DESC LIMIT 2").bind(idOrCode).all<OrderRow>();
  const matches = (result.results || []).map(rowToOrder);
  return { order: matches.length === 1 ? matches[0] : null, ambiguous: matches.length > 1 };
}

export async function listUserOrders(userId: string): Promise<Order[]> {
  const db = await ordersDb();
  if (!db) return [...memory.values()].filter(order => order.userId === userId).sort((a, b) => b.createdAt - a.createdAt);
  const result = await db.prepare("SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC").bind(userId).all<OrderRow>();
  return result.results.map(rowToOrder);
}

export async function updateOrderStatus(id: string, status: OrderStatus, email: string): Promise<Order | null> {
  const db = await ordersDb();
  const now = Date.now();
  if (!db) {
    const existing = memory.get(id);
    if (!existing) return null;
    const next = { ...existing, status, statusUpdatedAt: now, updatedBy: email };
    memory.set(id, next);
    return next;
  }
  await db.prepare("UPDATE orders SET status = ?, status_updated_at = ?, updated_by = ? WHERE id = ?")
    .bind(status, now, email, id).run();
  return getOrder(id);
}

// Best-effort per-visitor throttle for public order creation (10/minute).
export async function limitOrders(request: Request, purpose: "create" | "query" = "create") {
  const db = await database();
  const ip = request.headers.get("cf-connecting-ip") || "local-or-shared";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`orders:${purpose}:${ip}`));
  const id = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  const window = Math.floor(Date.now() / 60000);
  const max = purpose === "query" ? 30 : 10;
  const message = purpose === "query" ? "订单查询过于频繁，请稍后再试" : "下单过于频繁，请稍后再试";
  if (!db) {
    const old = memoryLimits.get(id);
    const attempts = old?.window === window ? old.attempts + 1 : 1;
    memoryLimits.set(id, { window, attempts });
    if (attempts > max) throw new Error(message);
    return;
  }
  await db.prepare("CREATE TABLE IF NOT EXISTS ai_request_limits (id TEXT PRIMARY KEY, window INTEGER NOT NULL, attempts INTEGER NOT NULL)").run();
  const row = await db.prepare("INSERT INTO ai_request_limits (id, window, attempts) VALUES (?, ?, 1) ON CONFLICT(id) DO UPDATE SET attempts=CASE WHEN window=excluded.window THEN attempts+1 ELSE 1 END, window=excluded.window RETURNING attempts")
    .bind(id, window).first<{ attempts: number }>();
  if (row && row.attempts > max) throw new Error(message);
}
