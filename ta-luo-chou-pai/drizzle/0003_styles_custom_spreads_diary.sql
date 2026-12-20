ALTER TABLE readings ADD COLUMN style TEXT NOT NULL DEFAULT '全盘合成';
--> statement-breakpoint
ALTER TABLE readings ADD COLUMN spread_name TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE readings ADD COLUMN shuffle_seed TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE readings ADD COLUMN source TEXT NOT NULL DEFAULT '抽牌';
--> statement-breakpoint
CREATE TABLE custom_spreads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  positions_json TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
