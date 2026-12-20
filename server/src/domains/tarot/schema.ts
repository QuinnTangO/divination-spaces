import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const readings = sqliteTable("tarot_readings", {
  importKey: text("import_key").unique(),
  id: integer("id").primaryKey({ autoIncrement: true }),
  question: text("question").notNull(),
  direction: text("direction").notNull(),
  spread: text("spread").notNull(),
  cardsJson: text("cards_json").notNull(),
  interpretationJson: text("interpretation_json").notNull(),
  sourcesJson: text("sources_json").notNull(),
  style: text("style").notNull().default("全盘合成"),
  spreadName: text("spread_name").notNull().default(""),
  shuffleSeed: text("shuffle_seed").notNull().default(""),
  source: text("source").notNull().default("抽牌"),
  // 客户端幂等键：同一键重复提交只生成一条解读（唯一索引，旧记录为 NULL）
  clientRequestId: text("client_request_id"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const followups = sqliteTable("tarot_followups", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  readingId: integer("reading_id").notNull().references(() => readings.id, { onDelete: "cascade" }),
  question: text("question").notNull(),
  answer: text("answer").notNull(),
  sourcesJson: text("sources_json").notNull().default("[]"),
  clientRequestId: text("client_request_id"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

/** 牌义多渠道检索缓存：key=牌id|正逆位|方向，30 天内复用，避免每次解读重复搜索。 */
export const cardMeaningCache = sqliteTable("tarot_card_meaning_cache", {
  cacheKey: text("cache_key").primaryKey(),
  snippetsJson: text("snippets_json").notNull(),
  sourcesJson: text("sources_json").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const dailyDraws = sqliteTable("tarot_daily_draws", {
  dateKey: text("date_key").primaryKey(),
  cardId: text("card_id").notNull(),
  reversed: integer("reversed").notNull(),
  revealedAt: integer("revealed_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});

export const customSpreads = sqliteTable("tarot_custom_spreads", {
  importKey: text("import_key").unique(),
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  positionsJson: text("positions_json").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});
