CREATE TABLE lesson_progress (
    user_id bigint NOT NULL REFERENCES account (id) ON DELETE CASCADE,
    lesson_id bigint NOT NULL REFERENCES lesson (id) ON DELETE CASCADE,
    last_viewed_at timestamptz NOT NULL,
    completed_at timestamptz,
    PRIMARY KEY (user_id, lesson_id),
    CHECK (completed_at IS NULL OR completed_at <= last_viewed_at)
);

CREATE INDEX lesson_progress_user_recency_idx
    ON lesson_progress (user_id, last_viewed_at DESC);
