ALTER TABLE visitors ADD COLUMN public_id TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE visitors ADD COLUMN x REAL NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE visitors ADD COLUMN z REAL NOT NULL DEFAULT 31;
--> statement-breakpoint
ALTER TABLE visitors ADD COLUMN yaw REAL NOT NULL DEFAULT 3.14159265;
--> statement-breakpoint
ALTER TABLE visitors ADD COLUMN is_seated INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE visitors ADD COLUMN queue_order INTEGER;
--> statement-breakpoint
ALTER TABLE visitors ADD COLUMN reserved_until INTEGER;
