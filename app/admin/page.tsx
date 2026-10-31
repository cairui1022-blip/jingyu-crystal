import { getChatGPTUser } from "@/app/chatgpt-auth";
import { headers } from "next/headers";
import { isPlatformHost } from "@/lib/admin-auth";
import { readSessionCookie, verifySessionToken } from "@/lib/admin-session";
import { AdminClient } from "./admin-client";
import { AdminLogin } from "./admin-login";
import "./admin.css";
import "./admin-login.css";

export const dynamic = "force-dynamic";

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ module?: string }> }) {
  const [chatUser, params, headerList] = await Promise.all([getChatGPTUser(), searchParams, headers()]);
  const host = headerList.get("host")?.split(":")[0];
  const isLocal = host === "localhost" || host === "127.0.0.1";
  // The platform identity header only counts on platform hosts; on the
  // Worker's own domains it is client-controlled and must not bypass the
  // password gate (mirrors lib/admin-auth.ts editorEmail).
  const user = isPlatformHost(host) ? chatUser : null;
  const sessionValid = await verifySessionToken(readSessionCookie(headerList.get("cookie")));
  const returnTo = params.module === "model" ? "/admin?module=model" : params.module === "orders" ? "/admin?module=orders" : "/admin";
  if (!user && !sessionValid && !isLocal) return <AdminLogin returnTo={returnTo} />;
  const displayName = user?.displayName || (sessionValid ? "管理员" : "内容管理员");
  const initialModule = params.module === "model" ? "model" : params.module === "orders" ? "orders" : undefined;
  return <AdminClient userName={displayName} initialModule={initialModule} />;
}
