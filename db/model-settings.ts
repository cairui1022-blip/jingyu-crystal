import { DEFAULT_MODEL_CONFIG, type ModelConfig, type ModelConfigView } from "@/lib/ai-types";
import { AIError } from "@/lib/deepseek";
import { database } from "./content";

type PrivateSettings = { config: ModelConfig; apiKey: string };

async function settingsDb() {
  const db = await database();
  if (!db) throw new AIError("模型配置存储未连接，请配置 D1 数据库", 503);
  await db.prepare("CREATE TABLE IF NOT EXISTS model_settings (id TEXT PRIMARY KEY, settings TEXT NOT NULL, updated_at INTEGER NOT NULL, updated_by TEXT NOT NULL)").run();
  return db;
}

export async function readModelSettings(): Promise<PrivateSettings> {
  const db = await settingsDb();
  const row = await db.prepare("SELECT settings FROM model_settings WHERE id = ?").bind("deepseek").first<{ settings: string }>();
  if (!row) return { config: { ...DEFAULT_MODEL_CONFIG }, apiKey: "" };
  try { return JSON.parse(row.settings) as PrivateSettings; } catch { throw new AIError("模型配置无法读取，请重新保存配置", 503); }
}

export function publicModelSettings(settings: PrivateSettings): ModelConfigView {
  return { ...settings.config, hasApiKey: Boolean(settings.apiKey) };
}

export async function writeModelSettings(settings: PrivateSettings, email: string) {
  const db = await settingsDb();
  await db.prepare("INSERT INTO model_settings (id, settings, updated_at, updated_by) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET settings=excluded.settings, updated_at=excluded.updated_at, updated_by=excluded.updated_by")
    .bind("deepseek", JSON.stringify(settings), Date.now(), email).run();
}

async function gatewaySecret(): Promise<string> {
  try {
    const { env } = await import("cloudflare:workers");
    return String((env as Record<string, unknown>).JY_GATEWAY_SECRET || "");
  } catch { return process.env.JY_GATEWAY_SECRET || ""; }
}

export async function limitGeneration(request: Request) {
  const db = await settingsDb();
  // cf-connecting-ip is injected by Cloudflare and cannot be forged, so it is
  // the default rate-limit key. The mobile gateway presents every visitor with
  // the gateway's own IP, so it forwards the real client IP in X-Forwarded-For
  // plus a shared-secret marker; only when that marker matches do we trust the
  // forwarded value. Direct visitors can set X-Forwarded-For freely, so without
  // the marker it is ignored (previously this let attackers rotate XFF to
  // bypass the per-visitor limit and burn model API credits).
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "";
  const secret = await gatewaySecret();
  const trustedGateway = Boolean(secret) && request.headers.get("x-jy-gateway") === secret;
  const ip = (trustedGateway && forwarded) || request.headers.get("cf-connecting-ip") || (forwarded || "local-or-shared");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip));
  const id = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  const window = Math.floor(Date.now() / 60000);
  await db.prepare("CREATE TABLE IF NOT EXISTS ai_request_limits (id TEXT PRIMARY KEY, window INTEGER NOT NULL, attempts INTEGER NOT NULL)").run();
  const row = await db.prepare("INSERT INTO ai_request_limits (id, window, attempts) VALUES (?, ?, 1) ON CONFLICT(id) DO UPDATE SET attempts=CASE WHEN window=excluded.window THEN attempts+1 ELSE 1 END, window=excluded.window RETURNING attempts")
    .bind(id, window).first<{ attempts: number }>();
  if (!row || row.attempts > 5) throw new AIError("请求过于频繁，请一分钟后重试", 429);
}
