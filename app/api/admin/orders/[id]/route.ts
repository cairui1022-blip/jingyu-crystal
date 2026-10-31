import { editorEmail, sameOrigin } from "@/lib/admin-auth";
import { getOrder, updateOrderStatus, ORDER_STATUSES, type OrderStatus } from "@/db/orders";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const email = await editorEmail(request);
  if (!email) return Response.json({ error: "请使用管理账号登录" }, { status: 401 });
  if (!sameOrigin(request)) return Response.json({ error: "不允许跨站修改订单" }, { status: 403 });
  const { id } = await context.params;
  let payload: Record<string, unknown>;
  try { payload = await request.json() as Record<string, unknown>; } catch { return Response.json({ error: "请求格式不正确" }, { status: 400 }); }
  const status = payload.status;
  if (typeof status !== "string" || !(ORDER_STATUSES as readonly string[]).includes(status)) return Response.json({ error: "订单状态不正确" }, { status: 400 });
  if (!await getOrder(id)) return Response.json({ error: "订单不存在" }, { status: 404 });
  const order = await updateOrderStatus(id, status as OrderStatus, email);
  return Response.json({ order }, { headers: { "Cache-Control": "no-store" } });
}
