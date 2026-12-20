DROP TABLE IF EXISTS entries;
--> statement-breakpoint
DROP TABLE IF EXISTS entry_details;
--> statement-breakpoint
CREATE TABLE profiles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL DEFAULT '',
  gender TEXT NOT NULL,
  birth_date TEXT NOT NULL,
  birth_time TEXT NOT NULL,
  place_name TEXT NOT NULL DEFAULT '',
  lat REAL NOT NULL,
  lon REAL NOT NULL,
  tz_offset_min INTEGER NOT NULL DEFAULT 480,
  frame TEXT NOT NULL DEFAULT '回归',
  hour_mode TEXT NOT NULL DEFAULT '真太阳时',
  chart TEXT NOT NULL,
  question TEXT NOT NULL DEFAULT '',
  interpretation TEXT,
  follow_ups TEXT NOT NULL DEFAULT '[]',
  created_at INTEGER NOT NULL
);
