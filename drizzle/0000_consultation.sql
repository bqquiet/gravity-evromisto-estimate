CREATE TABLE consultation_attempts (
  request_id TEXT PRIMARY KEY NOT NULL,
  signature TEXT NOT NULL,
  client_key TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  lease_until INTEGER NOT NULL DEFAULT 0,
  crm_id TEXT,
  telegram_id TEXT
);
--> statement-breakpoint
CREATE INDEX consultation_client_window ON consultation_attempts (client_key, created_at);
