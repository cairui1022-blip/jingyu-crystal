import type { SiteContent } from "@/app/content";
import type { SQLInputValue } from "node:sqlite";

type D1Statement = { bind: (...values: SQLInputValue[]) => D1Statement; first: <T>() => Promise<T | null>; all: <T>() => Promise<{ results: T[] }>; run: () => Promise<unknown> };
type D1 = { prepare: (sql: string) => D1Statement };
let localContent: SiteContent | null = null;
let sqlite: Promise<D1> | null = null;

async function localDatabase(): Promise<D1> {
  if (!sqlite) sqlite = (async () => {
    const { DatabaseSync } = await import("node:sqlite");
    const { mkdirSync } = await import("node:fs");
    const { dirname, resolve } = await import("node:path");
    const path = resolve(process.env.DATABASE_PATH || "storage/site.sqlite");
    mkdirSync(dirname(path), { recursive: true });
    const connection = new DatabaseSync(path);
    connection.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
    return {
      prepare(sql: string): D1Statement {
        let values: SQLInputValue[] = [];
        return {
          bind(...next: SQLInputValue[]) { values = next; return this; },
          async first<T>() { return (connection.prepare(sql).get(...values) as T | undefined) ?? null; },
          async all<T>() { return { results: connection.prepare(sql).all(...values) as T[] }; },
          async run() { return connection.prepare(sql).run(...values); },
        };
      },
    } satisfies D1;
  })();
  return sqlite;
}

export async function database(): Promise<D1 | null> {
  try {
    const { env } = await import("cloudflare:workers");
    return ((env as unknown as { DB?: D1 }).DB) ?? null;
  } catch {
    if (process.env.DATABASE_PATH || process.env.NODE_ENV === "production") return localDatabase();
    return null;
  }
}

async function ensureTable(db: D1) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS site_content (
    id TEXT PRIMARY KEY,
    content TEXT NOT NULL,
    updated_at INTEGER NOT NULL,
    updated_by TEXT NOT NULL
  )`).run();
}

export async function readSiteContent(): Promise<SiteContent | null> {
  const db = await database();
  if (!db) return localContent;
  await ensureTable(db);
  const row = await db.prepare("SELECT content FROM site_content WHERE id = ?").bind("main").first<{ content: string }>();
  if (!row?.content) return null;
  try { return JSON.parse(row.content) as SiteContent; } catch { return null; }
}

export async function writeSiteContent(content: SiteContent, email: string) {
  const db = await database();
  if (!db) { localContent = content; return; }
  await ensureTable(db);
  await db.prepare(`INSERT INTO site_content (id, content, updated_at, updated_by)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET content = excluded.content, updated_at = excluded.updated_at, updated_by = excluded.updated_by`)
    .bind("main", JSON.stringify(content), Date.now(), email).run();
}

export async function resetSiteContent() {
  const db = await database();
  if (!db) { localContent = null; return; }
  await ensureTable(db);
  await db.prepare("DELETE FROM site_content WHERE id = ?").bind("main").run();
}
