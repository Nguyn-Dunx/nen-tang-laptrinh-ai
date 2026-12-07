CREATE TABLE exercise_draft (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    lesson_id bigint NOT NULL REFERENCES lesson (id),
    document jsonb NOT NULL,
    revision bigint NOT NULL DEFAULT 1 CHECK (revision > 0),
    created_by bigint NOT NULL REFERENCES account (id),
    updated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    exercise_id bigint UNIQUE REFERENCES exercise (id),
    published_by bigint REFERENCES account (id),
    published_at timestamptz,
    CHECK ((exercise_id IS NULL) = (published_by IS NULL)),
    CHECK ((exercise_id IS NULL) = (published_at IS NULL))
);

CREATE INDEX exercise_draft_lesson_idx ON exercise_draft (lesson_id, id DESC);
