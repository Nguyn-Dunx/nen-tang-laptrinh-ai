CREATE INDEX submission_recent_failed_idx ON submission (finished_at)
    WHERE status = 'FAILED';
