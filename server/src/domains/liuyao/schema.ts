import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const readings = sqliteTable("liuyao_readings", {
  importKey: text("import_key").unique(),
  revision: integer("revision").notNull().default(0),
  versions: text("versions").notNull().default("[]"),
  id: integer("id").primaryKey({ autoIncrement: true }),
  question: text("question").notNull(),
  category: text("category").notNull(),
  lines: text("lines").notNull(),
  chart: text("chart").notNull(),
  interpretation: text("interpretation"),
  followUps: text("follow_ups").notNull().default("[]"),
  outcome: text("outcome").notNull().default(""),
  outcomeNote: text("outcome_note").notNull().default(""),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});
