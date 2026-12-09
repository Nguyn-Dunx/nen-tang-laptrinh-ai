CREATE TABLE tutor_interaction (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id bigint NOT NULL REFERENCES account (id) ON DELETE CASCADE,
    course_slug text NOT NULL,
    lesson_slug text NOT NULL,
    exercise_id bigint REFERENCES exercise (id) ON DELETE SET NULL,
    hint_level integer NOT NULL CHECK (hint_level BETWEEN 1 AND 3),
    outcome text NOT NULL CHECK (outcome IN ('SUCCESS', 'PROVIDER_ERROR')),
    input_tokens integer NOT NULL DEFAULT 0 CHECK (input_tokens >= 0),
    output_tokens integer NOT NULL DEFAULT 0 CHECK (output_tokens >= 0),
    latency_ms integer NOT NULL DEFAULT 0 CHECK (latency_ms >= 0),
    feedback text CHECK (feedback IS NULL OR feedback IN ('HELPFUL', 'NOT_HELPFUL')),
    feedback_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK ((feedback IS NULL) = (feedback_at IS NULL))
);

CREATE INDEX tutor_interaction_created_idx ON tutor_interaction (created_at DESC);
CREATE INDEX tutor_interaction_user_idx ON tutor_interaction (user_id, created_at DESC);
