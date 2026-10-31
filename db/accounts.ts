import { database } from "./content";
import { emptyAccountData, type AccountData, type AccountUser } from "@/lib/account-types";

export class AccountError extends Error {
  constructor(message: string, public status: number) { super(message); }
}
type UserRow = { id: string; username: string; password_hash: string; salt: string; data: string; version: number };
type SessionRow = { user_id: string; expires_at: number };
const users = new Map<string, UserRow>();
const sessions = new Map<string, SessionRow>();
const limits = new Map<string, { window: number; attempts: number }>();

export async function accountDatabase(request: Request) {
  const db = await database();
  if (!db) {
    const hostname = new URL(request.url).hostname;
    if (!["localhost", "127.0.0.1", "[::1]"].includes(hostname)) throw new AccountError("账号服务暂不可用，请稍后重试", 503);
    return null;
  }
  await db.prepare("CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, salt TEXT NOT NULL, data TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 0)").run();
  await db.prepare("CREATE TABLE IF NOT EXISTS account_sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires_at INTEGER NOT NULL)").run();
  await db.prepare("CREATE INDEX IF NOT EXISTS account_sessions_user ON account_sessions(user_id)").run();
  await db.prepare("CREATE TABLE IF NOT EXISTS account_limits (id TEXT PRIMARY KEY, window INTEGER NOT NULL, attempts INTEGER NOT NULL)").run();
  return db;
}

export async function findAccount(request: Request, username: string) {
  const db = await accountDatabase(request);
  return db ? db.prepare("SELECT * FROM accounts WHERE username = ?").bind(username).first<UserRow>() : [...users.values()].find(user => user.username === username) || null;
}

export async function registerAccount(request: Request, username: string, passwordHash: string, salt: string): Promise<AccountUser> {
  const db = await accountDatabase(request);
  const row: UserRow = { id: crypto.randomUUID(), username, password_hash: passwordHash, salt, data: JSON.stringify(emptyAccountData()), version: 0 };
  if (db) {
    const saved = await db.prepare("INSERT INTO accounts (id, username, password_hash, salt, data, version) VALUES (?, ?, ?, ?, ?, 0) ON CONFLICT(username) DO NOTHING RETURNING id")
      .bind(row.id, username, passwordHash, salt, row.data).first<{ id: string }>();
    if (!saved) throw new AccountError("无法注册，请检查输入或尝试其他用户名", 400);
  } else {
    if ([...users.values()].some(user => user.username === username)) throw new AccountError("无法注册，请检查输入或尝试其他用户名", 400);
    users.set(row.id, row);
  }
  return { id: row.id, username };
}

export async function saveSession(request: Request, hash: string, userId: string, expiresAt: number) {
  const db = await accountDatabase(request);
  const now = Date.now();
  if (db) {
    await db.prepare("DELETE FROM account_sessions WHERE expires_at <= ?").bind(now).run();
    await db.prepare("INSERT INTO account_sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)").bind(hash, userId, expiresAt).run();
  } else {
    for (const [key, session] of sessions) if (session.expires_at <= now) sessions.delete(key);
    sessions.set(hash, { user_id: userId, expires_at: expiresAt });
  }
}

export async function sessionAccount(request: Request, hash: string): Promise<AccountUser | null> {
  const db = await accountDatabase(request);
  if (db) {
    const row = await db.prepare("SELECT a.id, a.username FROM accounts a JOIN account_sessions s ON a.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?").bind(hash, Date.now()).first<AccountUser>();
    return row || null;
  }
  const session = sessions.get(hash);
  const user = session && session.expires_at > Date.now() ? users.get(session.user_id) : null;
  return user ? { id: user.id, username: user.username } : null;
}

export async function revokeSession(request: Request, hash: string) {
  const db = await accountDatabase(request);
  if (db) await db.prepare("DELETE FROM account_sessions WHERE token_hash = ?").bind(hash).run();
  else sessions.delete(hash);
}

export async function readAccountData(request: Request, userId: string) {
  const db = await accountDatabase(request);
  const row = db ? await db.prepare("SELECT data, version FROM accounts WHERE id = ?").bind(userId).first<{ data: string; version: number }>() : users.get(userId);
  if (!row) throw new AccountError("请先登录", 401);
  return { data: JSON.parse(row.data) as AccountData, version: row.version, storage: db ? "cloud" as const : "local-preview" as const };
}

export async function writeAccountData(request: Request, userId: string, data: AccountData, version: number) {
  const db = await accountDatabase(request);
  const serialized = JSON.stringify(data);
  if (db) {
    const row = await db.prepare("UPDATE accounts SET data = ?, version = version + 1 WHERE id = ? AND version = ? RETURNING version").bind(serialized, userId, version).first<{ version: number }>();
    if (!row) throw new AccountError("账号数据已更新，请刷新后重试", 409);
    return row.version;
  }
  const user = users.get(userId);
  if (!user || user.version !== version) throw new AccountError("账号数据已更新，请刷新后重试", 409);
  user.data = serialized; user.version++;
  return user.version;
}

export async function limitAccount(request: Request, id: string, max: number) {
  const db = await accountDatabase(request);
  const window = Math.floor(Date.now() / 900000);
  let attempts;
  if (db) {
    const row = await db.prepare("INSERT INTO account_limits (id, window, attempts) VALUES (?, ?, 1) ON CONFLICT(id) DO UPDATE SET attempts = CASE WHEN window = excluded.window THEN attempts + 1 ELSE 1 END, window = excluded.window RETURNING attempts").bind(id, window).first<{ attempts: number }>();
    attempts = row?.attempts || 0;
    await db.prepare("DELETE FROM account_limits WHERE window < ?").bind(window - 1).run();
  } else {
    for (const [key, value] of limits) if (value.window < window - 1) limits.delete(key);
    attempts = limits.get(id)?.window === window ? limits.get(id)!.attempts + 1 : 1;
    limits.set(id, { window, attempts });
  }
  if (attempts > max) throw new AccountError("操作过于频繁，请稍后再试", 429);
}
