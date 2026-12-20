import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

// 生辰档案：一人一盘，盘面由确定性引擎算定后存 JSON，解读与追问随档案保存。
export const profiles = sqliteTable("qizheng_profiles", {
  importKey: text("import_key").unique(),
  revision: integer("revision").notNull().default(0),
  versions: text("versions").notNull().default("[]"),
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull().default(""),
  gender: text("gender", { enum: ["男", "女"] }).notNull(),
  birthDate: text("birth_date").notNull(),
  birthTime: text("birth_time").notNull(),
  placeName: text("place_name").notNull().default(""),
  lat: real("lat").notNull(),
  lon: real("lon").notNull(),
  tzOffsetMin: integer("tz_offset_min").notNull().default(480),
  frame: text("frame", { enum: ["回归", "恒星"] }).notNull().default("回归"),
  hourMode: text("hour_mode", { enum: ["真太阳时", "钟表时"] }).notNull().default("真太阳时"),
  chart: text("chart").notNull(),
  question: text("question").notNull().default(""),
  interpretation: text("interpretation"),
  followUps: text("follow_ups").notNull().default("[]"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull().$defaultFn(() => new Date()),
});
