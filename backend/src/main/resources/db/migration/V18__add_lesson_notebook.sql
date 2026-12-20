CREATE TABLE lesson_notebook (
    user_id bigint NOT NULL REFERENCES account (id) ON DELETE CASCADE,
    lesson_id bigint NOT NULL REFERENCES lesson (id) ON DELETE CASCADE,
    bookmarked boolean NOT NULL,
    note text NOT NULL CHECK (char_length(note) <= 4000),
    revision uuid NOT NULL DEFAULT gen_random_uuid(),
    updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (user_id, lesson_id),
    CHECK (bookmarked OR note <> '')
);

CREATE INDEX lesson_notebook_recent_idx
    ON lesson_notebook (user_id, updated_at DESC, lesson_id DESC);
