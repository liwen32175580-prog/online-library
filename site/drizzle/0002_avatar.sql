ALTER TABLE visitors ADD COLUMN avatar TEXT NOT NULL DEFAULT 'default'
  CHECK (avatar IN ('default', 'poet', 'scribe'));
