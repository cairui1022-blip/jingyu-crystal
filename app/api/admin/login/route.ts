import { sameOrigin } from "@/lib/admin-auth";
import { AdminLoginLimitError, checkAdminPassword, createSessionToken, limitAdminLogin, sessionCookie, SESSION_TTL_MS } from "@/lib/admin-session";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return Response.json({ error: "不允许跨站登录" }, { status: 403 });
  try {
    await limitAdminLogin(request);
  } catch (error) {
    if (error instanceof AdminLoginLimitError) return Response.json({ error: error.message }, { status: 429 });
    throw error;
  }
  let password: unknown;
  try {
    const payload = await request.json() as Record<string, unknown>;
    password = payload.password;
  } catch {
    return Response.json({ error: "登录格式不正确" }, { status: 400 });
  }
  if (!await checkAdminPassword(password)) return Response.json({ error: "密码不正确" }, { status: 401 });
  const token = await createSessionToken();
  if (!token) return Response.json({ error: "服务端未配置管理密码" }, { status: 503 });
  const maxAge = Math.floor(SESSION_TTL_MS / 1000);
  return Response.json({ ok: true }, { headers: { "Set-Cookie": sessionCookie(token, maxAge), "Cache-Control": "no-store" } });
}
