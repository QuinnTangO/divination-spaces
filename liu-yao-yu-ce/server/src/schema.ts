import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const readings = sqliteTable("readings", {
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
