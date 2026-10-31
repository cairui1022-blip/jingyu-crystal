import { sameOrigin } from "@/lib/admin-auth";
import { currentAccount } from "@/lib/user-auth";
import { catalogVersion, normalizeSiteContent } from "@/lib/catalog";
import { readSiteContent } from "@/db/content";
import { buildOrderDesign, createOrder, limitOrders, publicOrder, orderForRequest, uniqueOrderNo, OrderConflictError, type Order, type OrderInput } from "@/db/orders";

export const dynamic = "force-dynamic";

function intArray(value: unknown): number[] {
  if (!Array.isArray(value) || value.some(item => !Number.isInteger(item))) throw new Error("商品配置格式不正确");
  return value;
}
function str(value: unknown, max: number): string {
  return typeof value === "string" ? value.slice(0, max) : "";
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return Response.json({ error: "不允许跨站提交订单" }, { status: 403 });
  let user;
  try { user = await currentAccount(request); }
  catch { return Response.json({ error: "账号服务暂不可用，请稍后重试" }, { status: 503 }); }
  let payload: Record<string, unknown>;
  try { payload = await request.json() as Record<string, unknown>; } catch { return Response.json({ error: "订单格式不正确" }, { status: 400 }); }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return Response.json({ error: "订单格式不正确" }, { status: 400 });
  if (payload.expectedUserId !== undefined && payload.expectedUserId !== (user?.id || null)) return Response.json({ error: "登录账号已改变，请刷新后重新确认订单" }, { status: 409 });
  const requestId = payload.requestId;
  if (typeof requestId !== "string" || !/^[a-zA-Z0-9_-]{8,100}$/.test(requestId)) return Response.json({ error: "请提供有效订单幂等键" }, { status: 400 });
  let beads: number[], parts: number[], partPositions: number[];
  try { beads = intArray(payload.beads); parts = intArray(payload.parts); partPositions = intArray(payload.partPositions); }
  catch { return Response.json({ error: "商品配置格式不正确" }, { status: 400 }); }
  if (!beads.length) return Response.json({ error: "请先完成手串设计再下单" }, { status: 400 });
  const address = (payload.address || {}) as Record<string, unknown>;
  const name = str(address.name, 40).trim();
  const phone = typeof address.phone === "string" ? address.phone.trim() : "";
  const detail = str(address.detail, 200).trim();
  if (!name || !/^1\d{10}$/.test(phone) || !detail) return Response.json({ error: "请完善收货人、手机号与收货地址" }, { status: 400 });
  const wristSize = payload.wristSize;
  if (typeof wristSize !== "number" || !Number.isFinite(wristSize) || wristSize < 10 || wristSize > 25) return Response.json({ error: "手围尺寸不正确" }, { status: 400 });
  try { await limitOrders(request); } catch (error) { return Response.json({ error: error instanceof Error ? error.message : "下单过于频繁，请稍后再试" }, { status: 429 }); }
  const content = normalizeSiteContent(await readSiteContent());
  const blessingRaw = (payload.blessing || {}) as Record<string, unknown>;
  const input: OrderInput = {
    title: str(payload.title, 40), wristSize,
    beads, parts, partPositions,
    cord: payload.cord as number,
    giftIndex: payload.giftIndex as number,
    blessing: { enabled: blessingRaw.enabled === true, text: str(blessingRaw.text, 30) },
    note: str(payload.note, 40),
    couponIndex: payload.couponIndex === undefined ? -1 : payload.couponIndex as number,
  };
  const hashBytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify({ input, name, phone, detail, userId: user?.id || null })));
  const requestHash = Array.from(new Uint8Array(hashBytes), byte => byte.toString(16).padStart(2, "0")).join("");
  try {
    const existing = await orderForRequest(requestId, requestHash);
    if (existing) return Response.json(publicOrder(existing), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const conflict = error instanceof OrderConflictError;
    return Response.json({ error: conflict ? error.message : "订单查询失败，请稍后重试" }, { status: conflict ? 409 : 503 });
  }
  if (payload.catalogVersion !== undefined && (typeof payload.catalogVersion !== "string" || payload.catalogVersion !== await catalogVersion(content))) {
    return Response.json({ error: "商品目录已更新，请重新确认设计后下单" }, { status: 409 });
  }
  let design;
  try { design = buildOrderDesign(content, input); }
  catch (error) { return Response.json({ error: error instanceof Error ? error.message : "商品配置不正确" }, { status: 400 }); }
  const now = Date.now();
  let id: string;
  try { id = await uniqueOrderNo(); }
  catch { return Response.json({ error: "订单号生成失败，请重试" }, { status: 503 }); }
  const order: Order = {
    id, createdAt: now, customerName: name, customerPhone: phone, address: detail, userId: user?.id || null,
    design, total: design.total, status: "submitted", statusUpdatedAt: now, updatedBy: "顾客下单",
  };
  try {
    const saved = await createOrder(order, requestId, requestHash);
    return Response.json(publicOrder(saved), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const conflict = error instanceof OrderConflictError;
    return Response.json({ error: conflict ? error.message : "订单保存失败，请稍后重试" }, { status: conflict ? 409 : 503 });
  }
}
