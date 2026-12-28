-- Prior decisions have no reliable submission timestamp.
ALTER TABLE blog_review ADD COLUMN submitted_at timestamptz;
