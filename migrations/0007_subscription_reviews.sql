-- "Still using it": when the household last confirmed a long-running subscription, so the question rests for a year.
CREATE TABLE subscription_reviews (
  household_id TEXT NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  sub_key TEXT NOT NULL,
  kept_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (household_id, sub_key)
);
