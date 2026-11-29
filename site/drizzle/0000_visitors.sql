CREATE TABLE IF NOT EXISTS visitors (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  room_id TEXT NOT NULL,
  seat_id INTEGER,
  last_seen INTEGER NOT NULL,
  UNIQUE(room_id, seat_id)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS visitors_seen ON visitors(last_seen);
