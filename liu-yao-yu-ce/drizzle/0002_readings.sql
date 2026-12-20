DROP TABLE IF EXISTS entry_details;
--> statement-breakpoint
DROP TABLE IF EXISTS entries;
--> statement-breakpoint
CREATE TABLE readings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  question TEXT NOT NULL,
  category TEXT NOT NULL,
  lines TEXT NOT NULL,
  chart TEXT NOT NULL,
  interpretation TEXT,
  follow_ups TEXT NOT NULL DEFAULT '[]',
  created_at INTEGER NOT NULL
);
