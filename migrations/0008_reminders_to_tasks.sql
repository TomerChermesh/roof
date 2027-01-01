-- Reminders that aren't payments are tasks: move them to the tasks with the same title, date and repeat.
INSERT INTO tasks (id, household_id, title, due_date, recurrence, kind, created_by, created_at)
SELECT lower(hex(randomblob(16))), household_id, title, next_due, recurrence, 'regular', created_by, created_at
FROM reminders WHERE kind = 'other' AND active = 1;
DELETE FROM reminders WHERE kind = 'other';
