CREATE TABLE course_author_assignment (
    course_id bigint NOT NULL REFERENCES course (id) ON DELETE CASCADE,
    author_id bigint NOT NULL REFERENCES account (id) ON DELETE CASCADE,
    assigned_by bigint NOT NULL REFERENCES account (id),
    assigned_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (course_id, author_id)
);

CREATE INDEX course_author_assignment_author_idx ON course_author_assignment (author_id, course_id);

CREATE TABLE lesson_draft (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    course_id bigint NOT NULL REFERENCES course (id),
    author_id bigint NOT NULL REFERENCES account (id),
    lesson_id bigint UNIQUE REFERENCES lesson (id),
    slug varchar(100) NOT NULL,
    title varchar(200) NOT NULL,
    body_markdown text NOT NULL,
    revision bigint NOT NULL DEFAULT 1 CHECK (revision > 0),
    status text NOT NULL DEFAULT 'DRAFT'
        CHECK (status IN ('DRAFT', 'IN_REVIEW', 'CHANGES_REQUESTED', 'APPROVED', 'PUBLISHED')),
    updated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (course_id, slug)
);

CREATE INDEX lesson_draft_author_course_idx ON lesson_draft (author_id, course_id, id);

CREATE TABLE lesson_review (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    draft_id bigint NOT NULL REFERENCES lesson_draft (id),
    revision bigint NOT NULL CHECK (revision > 0),
    title varchar(200) NOT NULL,
    body_markdown text NOT NULL,
    target_updated_at timestamptz,
    status text NOT NULL DEFAULT 'IN_REVIEW'
        CHECK (status IN ('IN_REVIEW', 'CHANGES_REQUESTED', 'APPROVED', 'PUBLISHED')),
    submitted_by bigint NOT NULL REFERENCES account (id),
    submitted_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    decided_by bigint REFERENCES account (id),
    decided_at timestamptz,
    comment varchar(1500),
    published_by bigint REFERENCES account (id),
    published_at timestamptz,
    restored_from_review_id bigint REFERENCES lesson_review (id),
    UNIQUE (draft_id, revision),
    CHECK ((decided_by IS NULL) = (decided_at IS NULL)),
    CHECK ((status = 'PUBLISHED') = (published_by IS NOT NULL AND published_at IS NOT NULL))
);

CREATE INDEX lesson_review_queue_idx ON lesson_review (status, submitted_at DESC, id DESC);

CREATE TABLE lesson_review_decision (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    review_id bigint NOT NULL REFERENCES lesson_review (id),
    status text NOT NULL CHECK (status IN ('APPROVED', 'CHANGES_REQUESTED')),
    actor_id bigint NOT NULL REFERENCES account (id),
    comment varchar(1500),
    decided_at timestamptz NOT NULL
);

CREATE INDEX lesson_review_decision_history_idx ON lesson_review_decision (review_id, id);
