import { editorEmail } from "@/lib/admin-auth";
import { listOrders } from "@/db/orders";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!await editorEmail(request)) return Response.json({ error: "请使用管理账号登录" }, { status: 401 });
  try {
    return Response.json({ orders: await listOrders() }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "读取订单失败，请稍后重试" }, { status: 500 });
  }
}
