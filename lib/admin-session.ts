// Server-only: admin password-gate session (HMAC-signed httpOnly cookie).
// Mirrors the cloudflare:workers env access pattern used in lib/admin-auth.ts.

const COOKIE_NAME = "jy_admin";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const KEY_PREFIX = "jingyu-admin-session-v1:";

async function adminPassword(): Promise<string> {
  try {
    const { env } = await import("cloudflare:workers");
    const value = (env as Record<string, unknown>).ADMIN_PASSWORD;
    if (typeof value === "string" && value) return value;
  } catch {
    // fall through to process.env
  }
  const fallback = process.env.ADMIN_PASSWORD;
  return typeof fallback === "string" ? fallback : "";
}

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer), byte => byte.toString(16).padStart(2, "0")).join("");
}

async function sign(password: string, data: string): Promise<string> {
  const enc = new TextEncoder();
  const base = await crypto.subtle.digest("SHA-256", enc.encode(KEY_PREFIX + password));
  const key = await crypto.subtle.importKey("raw", base, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, enc.encode(data));
  return toHex(signature);
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function checkAdminPassword(input: unknown): Promise<boolean> {
  const password = await adminPassword();
  if (!password || typeof input !== "string" || !input) return false;
  return safeEqual(password, input);
}

export async function createSessionToken(): Promise<string | null> {
  const password = await adminPassword();
  if (!password) return null;
  const expires = Date.now() + SESSION_TTL_MS;
  return `${expires}.${await sign(password, String(expires))}`;
}

export async function verifySessionToken(token: string | null): Promise<boolean> {
  if (!token) return false;
  const password = await adminPassword();
  if (!password) return false;
  const dot = token.indexOf(".");
  if (dot <= 0) return false;
  const expiresText = token.slice(0, dot);
  const signature = token.slice(dot + 1);
  const expires = Number(expiresText);
  if (!Number.isFinite(expires) || expires < Date.now()) return false;
  return safeEqual(await sign(password, expiresText), signature);
}

export function readSessionCookie(cookieHeader: string | null): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const eq = part.indexOf("=");
    if (eq < 0) continue;
    if (part.slice(0, eq).trim() === COOKIE_NAME) {
      const raw = part.slice(eq + 1).trim();
      try { return decodeURIComponent(raw); } catch { return raw; }
    }
  }
  return null;
}

export async function validAdminSession(request: Request): Promise<boolean> {
  return verifySessionToken(readSessionCookie(request.headers.get("cookie")));
}

export function sessionCookie(token: string, maxAgeSeconds: number): string {
  return `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAgeSeconds}`;
}

export function clearSessionCookie(): string {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}

export class AdminLoginLimitError extends Error {
  constructor() { super("登录尝试过于频繁，请15分钟后再试"); }
}

const loginLimits = new Map<string, { window: number; attempts: number }>();

// Brute-force protection for the single global admin password: 10 attempts per
// 15 minutes per client IP (cf-connecting-ip is Cloudflare-injected and not
// forgeable). Mirrors the account-login limiter in db/accounts.ts.
export async function limitAdminLogin(request: Request): Promise<void> {
  const ip = request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local-or-shared";
  const id = `admin-login:${ip}`;
  const window = Math.floor(Date.now() / 900000);
  let attempts: number;
  try {
    const { database } = await import("@/db/content");
    const db = await database();
    if (db) {
      await db.prepare("CREATE TABLE IF NOT EXISTS admin_login_limits (id TEXT PRIMARY KEY, window INTEGER NOT NULL, attempts INTEGER NOT NULL)").run();
      const row = await db.prepare("INSERT INTO admin_login_limits (id, window, attempts) VALUES (?, ?, 1) ON CONFLICT(id) DO UPDATE SET attempts = CASE WHEN window = excluded.window THEN attempts + 1 ELSE 1 END, window = excluded.window RETURNING attempts").bind(id, window).first<{ attempts: number }>();
      attempts = row?.attempts || 0;
      await db.prepare("DELETE FROM admin_login_limits WHERE window < ?").bind(window - 1).run();
    } else {
      for (const [key, value] of loginLimits) if (value.window < window - 1) loginLimits.delete(key);
      attempts = loginLimits.get(id)?.window === window ? loginLimits.get(id)!.attempts + 1 : 1;
      loginLimits.set(id, { window, attempts });
    }
  } catch {
    // Without storage the limiter degrades to no-op rather than locking the
    // admin out of the console.
    return;
  }
  if (attempts > 10) throw new AdminLoginLimitError();
}

export { COOKIE_NAME, SESSION_TTL_MS };
