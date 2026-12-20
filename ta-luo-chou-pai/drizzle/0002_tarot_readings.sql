DROP TABLE IF EXISTS entries;
--> statement-breakpoint
DROP TABLE IF EXISTS entry_details;
--> statement-breakpoint
CREATE TABLE readings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  question TEXT NOT NULL,
  direction TEXT NOT NULL,
  spread TEXT NOT NULL,
  cards_json TEXT NOT NULL,
  interpretation_json TEXT NOT NULL,
  sources_json TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE followups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reading_id INTEGER NOT NULL,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE daily_draws (
  date_key TEXT PRIMARY KEY,
  card_id TEXT NOT NULL,
  reversed INTEGER NOT NULL,
  revealed_at INTEGER NOT NULL
);
