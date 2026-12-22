CREATE TABLE lesson_feedback (
    lesson_id bigint NOT NULL REFERENCES lesson (id) ON DELETE CASCADE,
    response_id uuid NOT NULL,
    helpful boolean NOT NULL,
    PRIMARY KEY (lesson_id, response_id)
);
