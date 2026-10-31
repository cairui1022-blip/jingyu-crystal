import { getOrderByIdOrCode, limitOrders, publicOrder, ORDER_CODE_PATTERN } from "@/db/orders";
import { currentAccount } from "@/lib/user-auth";
import { editorEmail } from "@/lib/admin-auth";

const LEGACY_ORDER_PATTERN = /^JY(?:\d{14}|\d{8}[a-f0-9]{32})$/;
export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ orderNo: string }> }) {
  try { await limitOrders(request, "query"); }
  catch { return Response.json({ error: "订单查询过于频繁，请稍后再试" }, { status: 429 }); }
  const { orderNo } = await context.params;
  if (!LEGACY_ORDER_PATTERN.test(orderNo) && !ORDER_CODE_PATTERN.test(orderNo)) return Response.json({ error: "订单号格式不正确" }, { status: 400 });
  const { order, ambiguous } = await getOrderByIdOrCode(orderNo);
  if (ambiguous) return Response.json({ error: "该订单号后 6 位匹配到多个订单，请使用完整订单号" }, { status: 400 });
  if (!order) return Response.json({ error: "未找到该订单，请核对订单号" }, { status: 404 });
  if (order.userId) {
    try {
      const user = await currentAccount(request);
      if (user?.id !== order.userId && !await editorEmail(request)) return Response.json({ error: "未找到该订单，请核对订单号" }, { status: 404 });
    } catch { return Response.json({ error: "账号服务暂不可用，请稍后重试" }, { status: 503 }); }
  }
  return Response.json(publicOrder(order), { headers: { "Cache-Control": "no-store" } });
}
