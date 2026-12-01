CREATE TABLE IF NOT EXISTS lead_mail (
  id TEXT PRIMARY KEY,
  lead_id TEXT NOT NULL REFERENCES leads(id),
  kind TEXT NOT NULL CHECK(kind IN ('admin','customer')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','sending','sent','failed','uncertain')),
  attempts INTEGER NOT NULL DEFAULT 0,
  next_attempt INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  UNIQUE(lead_id,kind)
);
CREATE INDEX IF NOT EXISTS lead_mail_pending ON lead_mail(status,next_attempt);
