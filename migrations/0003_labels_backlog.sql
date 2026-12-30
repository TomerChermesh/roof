-- Mail still to read in the current window (first sync or a long gap). The hourly job carries on.
ALTER TABLE user_prefs ADD COLUMN gmail_backlog INTEGER NOT NULL DEFAULT 0;

-- Read mail again with the new rules (Gmail labels, building committee, more senders) and two
-- years of history: forget messages that didn't become a bill, and restart the window.
DELETE FROM gmail_seen WHERE NOT EXISTS (
  SELECT 1 FROM bills b WHERE b.household_id = gmail_seen.household_id AND b.source_ref = 'gmail:' || gmail_seen.message_id
);
UPDATE user_prefs SET last_gmail_sync_at = NULL, gmail_backlog = 1 WHERE gmail_enabled = 1;
UPDATE households SET last_sync_at = NULL;
