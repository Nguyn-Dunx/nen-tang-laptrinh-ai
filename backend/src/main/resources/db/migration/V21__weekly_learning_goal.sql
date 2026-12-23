CREATE TABLE weekly_learning_goal (
    user_id bigint PRIMARY KEY REFERENCES account(id) ON DELETE CASCADE,
    lessons smallint NOT NULL CHECK (lessons BETWEEN 1 AND 21)
);
CREATE INDEX lesson_progress_week_idx ON lesson_progress (user_id, completed_at)
    WHERE completed_at IS NOT NULL;
