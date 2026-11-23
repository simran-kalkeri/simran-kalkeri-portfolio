import { sqliteTable, text, integer, index } from "drizzle-orm/sqlite-core";

export const chatLimits = sqliteTable("chat_limits", {
  bucket: text("bucket").primaryKey(),
  used: integer("used").notNull().default(0),
  expiresAt: integer("expires_at").notNull(),
}, (table) => [index("chat_limits_expiry").on(table.expiresAt)]);
