-- How a bill's amount was found: ok (read from the email or PDF), pending (PDF not read yet),
-- guess (picked from a PDF without labels), missing (couldn't be read; the household fills it in).
ALTER TABLE bills ADD COLUMN amount_status TEXT NOT NULL DEFAULT 'ok';
-- Gmail attachment id of the bill's PDF, so the app can read it later.
ALTER TABLE bills ADD COLUMN attachment_id TEXT;
