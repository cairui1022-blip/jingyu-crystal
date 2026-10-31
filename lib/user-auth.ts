import { sameOrigin } from "./admin-auth";
import { validAccountData, type AccountSnapshot, type AccountUser } from "./account-types";
import { AccountError, accountDatabase, findAccount, limitAccount, readAccountData, registerAccount, revokeSession, saveSession, sessionAccount, writeAccountData } from "@/db/accounts";
import { listUserOrders } from "@/db/orders";

const COOKIE = "jingyu_account";
const SESSION_SECONDS = 30 * 24 * 60 * 60;
const hex = (bytes: Uint8Array) => Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
const random = () => hex(crypto.getRandomValues(new Uint8Array(32)));
export async function tokenHash(token: string) {
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token))));
}
export async function passwordHash(password: string, salt: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  return hex(new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode(salt), iterations: 100000 }, key, 256)));
}
function equal(a: string, b: string) {
  let difference = a.length ^ b.length;
  for (let index = 0; index < Math.max(a.length, b.length); index++) difference |= (a.charCodeAt(index) || 0) ^ (b.charCodeAt(index) || 0);
  return difference === 0;
}
function cookieToken(request: Request) {
  const token = (request.headers.get("cookie") || "").split(";").map(value => value.trim()).find(value => value.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  return token && /^[a-f0-9]{64}$/.test(token) ? token : null;
}
function cookie(request: Request, token: string, seconds: number) {
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(new URL(request.url).hostname);
  return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${seconds}${local ? "" : "; Secure"}`;
}
export async function currentAccount(request: Request): Promise<AccountUser | null> {
  const token = cookieToken(request);
  return token ? sessionAccount(request, await tokenHash(token)) : null;
}
async function snapshot(request: Request, user: AccountUser): Promise<AccountSnapshot> {
  return { user, ...await readAccountData(request, user.id), orders: (await listUserOrders(user.id)).map(order => order.id) };
}
async function body(request: Request, max: number): Promise<Record<string, unknown>> {
  const length = request.headers.get("content-length");
  if (length && (!/^\d+$/.test(length) || Number(length) > max)) throw new AccountError("请求内容过大或格式不正确", 413);
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json") || !request.body) throw new AccountError("请求格式不正确", 400);
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const chunk = await reader.read();
    if (chunk.done) break;
    size += chunk.value.byteLength;
    if (size > max) { await reader.cancel(); throw new AccountError("请求内容过大", 413); }
    chunks.push(chunk.value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  let value;
  try { value = JSON.parse(await new Response(bytes).text()); } catch { throw new AccountError("请求格式不正确", 400); }
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new AccountError("请求格式不正确", 400);
  return value;
}
export async function accountHandler(request: Request, action: "get" | "register" | "login" | "logout" | "data") {
  const headers: Record<string, string> = { "Cache-Control": "no-store" };
  try {
    if (action !== "get" && !sameOrigin(request)) throw new AccountError("不允许跨站操作", 403);
    await accountDatabase(request);
    if (action === "get") {
      const user = await currentAccount(request);
      return Response.json(user ? await snapshot(request, user) : { user: null }, { headers });
    }
    if (action === "logout") {
      const payload = await body(request, 1024);
      if (Object.keys(payload).length) throw new AccountError("请求格式不正确", 400);
      const token = cookieToken(request);
      if (token) await revokeSession(request, await tokenHash(token));
      headers["Set-Cookie"] = cookie(request, "", 0);
      return Response.json({ user: null }, { headers });
    }
    if (action === "data") {
      const user = await currentAccount(request);
      if (!user) throw new AccountError("请先登录", 401);
      const payload = await body(request, 1024 * 1024);
      if (Object.keys(payload).some(key => !["data", "version", "expectedUserId"].includes(key)) || typeof payload.expectedUserId !== "string" || !Number.isSafeInteger(payload.version) || Number(payload.version) < 0 || !validAccountData(payload.data)) throw new AccountError("账号数据格式不正确", 400);
      if (payload.expectedUserId !== user.id) throw new AccountError("登录账号已改变，请刷新后重试", 409);
      return Response.json({ version: await writeAccountData(request, user.id, payload.data, payload.version as number) }, { headers });
    }
    const ip = request.headers.get("cf-connecting-ip") || "local-or-shared";
    await limitAccount(request, await tokenHash(`${action}:ip:${ip}`), action === "register" ? 5 : 20);
    const payload = await body(request, 4096);
    if (Object.keys(payload).some(key => !["username", "password"].includes(key)) || typeof payload.username !== "string" || !/^[a-zA-Z0-9_-]{3,32}$/.test(payload.username) || typeof payload.password !== "string" || payload.password.length < 8 || payload.password.length > 128) throw new AccountError("用户名或密码格式不正确", 400);
    const username = payload.username.toLowerCase();
    let user: AccountUser;
    if (action === "register") {
      const salt = random();
      user = await registerAccount(request, username, await passwordHash(payload.password, salt), salt);
    } else {
      await limitAccount(request, await tokenHash(`login:username:${username}`), 10);
      const row = await findAccount(request, username);
      const hash = await passwordHash(payload.password, row?.salt || "account-login-missing-user-salt");
      if (!row || !equal(hash, row.password_hash)) throw new AccountError("用户名或密码不正确", 401);
      user = { id: row.id, username: row.username };
    }
    const previousToken = cookieToken(request);
    if (previousToken) await revokeSession(request, await tokenHash(previousToken));
    const token = random();
    await saveSession(request, await tokenHash(token), user.id, Date.now() + SESSION_SECONDS * 1000);
    headers["Set-Cookie"] = cookie(request, token, SESSION_SECONDS);
    return Response.json(await snapshot(request, user), { headers });
  } catch (error) {
    return Response.json({ error: error instanceof AccountError ? error.message : "账号服务暂不可用，请稍后重试" }, { status: error instanceof AccountError ? error.status : 503, headers });
  }
}
