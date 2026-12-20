ALTER TABLE tarot_readings ADD COLUMN import_key TEXT;
--> statement-breakpoint
CREATE UNIQUE INDEX tarot_readings_import ON tarot_readings(import_key);
--> statement-breakpoint
ALTER TABLE tarot_custom_spreads ADD COLUMN import_key TEXT;
--> statement-breakpoint
CREATE UNIQUE INDEX tarot_spreads_import ON tarot_custom_spreads(import_key);
--> statement-breakpoint
ALTER TABLE liuyao_readings ADD COLUMN import_key TEXT;
--> statement-breakpoint
CREATE UNIQUE INDEX liuyao_readings_import ON liuyao_readings(import_key);
--> statement-breakpoint
ALTER TABLE qizheng_profiles ADD COLUMN import_key TEXT;
--> statement-breakpoint
CREATE UNIQUE INDEX qizheng_profiles_import ON qizheng_profiles(import_key);
--> statement-breakpoint
ALTER TABLE liuyao_readings ADD COLUMN revision INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE liuyao_readings ADD COLUMN versions TEXT NOT NULL DEFAULT '[]';
--> statement-breakpoint
ALTER TABLE qizheng_profiles ADD COLUMN revision INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE qizheng_profiles ADD COLUMN versions TEXT NOT NULL DEFAULT '[]';
