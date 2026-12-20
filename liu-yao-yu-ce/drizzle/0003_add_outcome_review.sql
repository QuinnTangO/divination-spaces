ALTER TABLE readings ADD COLUMN outcome TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE readings ADD COLUMN outcome_note TEXT NOT NULL DEFAULT '';
