import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const siteContent = sqliteTable("site_content", {
  id: text("id").primaryKey(),
  content: text("content").notNull(),
  updatedAt: integer("updated_at").notNull(),
  updatedBy: text("updated_by").notNull(),
});

export const modelSettings = sqliteTable("model_settings", {
  id: text("id").primaryKey(),
  settings: text("settings").notNull(),
  updatedAt: integer("updated_at").notNull(),
  updatedBy: text("updated_by").notNull(),
});

export const aiRequestLimits = sqliteTable("ai_request_limits", {
  id: text("id").primaryKey(),
  window: integer("window").notNull(),
  attempts: integer("attempts").notNull(),
});

export const orders = sqliteTable("orders", {
  id: text("id").primaryKey(),
  createdAt: integer("created_at").notNull(),
  customerName: text("customer_name").notNull(),
  customerPhone: text("customer_phone").notNull(),
  address: text("address").notNull(),
  design: text("design").notNull(),
  total: integer("total").notNull(),
  status: text("status").notNull(),
  statusUpdatedAt: integer("status_updated_at").notNull(),
  updatedBy: text("updated_by").notNull(),
  requestId: text("request_id").unique(),
  requestHash: text("request_hash"),
  userId: text("user_id"),
});

export const accounts = sqliteTable("accounts", {
  id: text("id").primaryKey(),
  username: text("username").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  salt: text("salt").notNull(),
  data: text("data").notNull(),
  version: integer("version").notNull().default(0),
});
export const accountSessions = sqliteTable("account_sessions", {
  tokenHash: text("token_hash").primaryKey(),
  userId: text("user_id").notNull(),
  expiresAt: integer("expires_at").notNull(),
});
export const accountLimits = sqliteTable("account_limits", {
  id: text("id").primaryKey(),
  window: integer("window").notNull(),
  attempts: integer("attempts").notNull(),
});
