CREATE TABLE weekly_learning_goal (
    user_id bigint PRIMARY KEY REFERENCES account (id) ON DELETE CASCADE,
    days_per_week smallint NOT NULL CHECK (days_per_week BETWEEN 0 AND 7)
);

CREATE INDEX lesson_progress_user_completion_idx
    ON lesson_progress (user_id, completed_at) WHERE completed_at IS NOT NULL;
