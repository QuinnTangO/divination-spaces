ALTER TABLE readings ADD COLUMN client_request_id TEXT;
--> statement-breakpoint
CREATE UNIQUE INDEX readings_client_request_id_idx ON readings (client_request_id);
--> statement-breakpoint
ALTER TABLE followups ADD COLUMN client_request_id TEXT;
--> statement-breakpoint
CREATE UNIQUE INDEX followups_client_request_id_idx ON followups (client_request_id);
--> statement-breakpoint
CREATE TABLE card_meaning_cache (
  cache_key TEXT PRIMARY KEY,
  snippets_json TEXT NOT NULL,
  sources_json TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
