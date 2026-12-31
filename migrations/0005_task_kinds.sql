-- Tasks come in kinds: a regular task, home maintenance, or a renewal (lease, insurance) that
-- shows up remind_days before its date.
ALTER TABLE tasks ADD COLUMN kind TEXT NOT NULL DEFAULT 'regular';
ALTER TABLE tasks ADD COLUMN remind_days INTEGER;
