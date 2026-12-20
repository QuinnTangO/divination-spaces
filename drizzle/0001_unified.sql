CREATE TABLE tarot_readings (
  id INTEGER PRIMARY KEY AUTOINCREMENT, question TEXT NOT NULL, direction TEXT NOT NULL, spread TEXT NOT NULL,
  cards_json TEXT NOT NULL, interpretation_json TEXT NOT NULL, sources_json TEXT NOT NULL,
  style TEXT NOT NULL DEFAULT '全盘合成', spread_name TEXT NOT NULL DEFAULT '', shuffle_seed TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT '抽牌', client_request_id TEXT, created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX tarot_readings_client_request_id_unique ON tarot_readings(client_request_id);
--> statement-breakpoint
CREATE TABLE tarot_followups (
  id INTEGER PRIMARY KEY AUTOINCREMENT, reading_id INTEGER NOT NULL REFERENCES tarot_readings(id) ON DELETE CASCADE, question TEXT NOT NULL, answer TEXT NOT NULL,
  sources_json TEXT NOT NULL DEFAULT '[]', client_request_id TEXT, created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX tarot_followups_client_request_id_unique ON tarot_followups(client_request_id);
--> statement-breakpoint
CREATE INDEX tarot_followups_reading_idx ON tarot_followups(reading_id);
--> statement-breakpoint
CREATE TABLE tarot_card_meaning_cache (cache_key TEXT PRIMARY KEY, snippets_json TEXT NOT NULL, sources_json TEXT NOT NULL, updated_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE tarot_daily_draws (date_key TEXT PRIMARY KEY, card_id TEXT NOT NULL, reversed INTEGER NOT NULL, revealed_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE tarot_custom_spreads (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, positions_json TEXT NOT NULL, created_at INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE liuyao_readings (
  id INTEGER PRIMARY KEY AUTOINCREMENT, question TEXT NOT NULL, category TEXT NOT NULL, lines TEXT NOT NULL, chart TEXT NOT NULL,
  interpretation TEXT, follow_ups TEXT NOT NULL DEFAULT '[]', outcome TEXT NOT NULL DEFAULT '', outcome_note TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE qizheng_profiles (
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL DEFAULT '', gender TEXT NOT NULL, birth_date TEXT NOT NULL, birth_time TEXT NOT NULL,
  place_name TEXT NOT NULL DEFAULT '', lat REAL NOT NULL, lon REAL NOT NULL, tz_offset_min INTEGER NOT NULL DEFAULT 480,
  frame TEXT NOT NULL DEFAULT '回归', hour_mode TEXT NOT NULL DEFAULT '真太阳时', chart TEXT NOT NULL, question TEXT NOT NULL DEFAULT '',
  interpretation TEXT, follow_ups TEXT NOT NULL DEFAULT '[]', created_at INTEGER NOT NULL
);
