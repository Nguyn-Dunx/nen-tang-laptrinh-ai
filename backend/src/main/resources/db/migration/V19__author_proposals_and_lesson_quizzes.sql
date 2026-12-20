CREATE TABLE lesson_quiz (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    lesson_id bigint NOT NULL REFERENCES lesson(id),
    questions jsonb NOT NULL CHECK (jsonb_array_length(questions) BETWEEN 1 AND 10),
    published_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX lesson_quiz_latest_idx ON lesson_quiz (lesson_id, id DESC);

CREATE TABLE lesson_quiz_result (
    user_id bigint NOT NULL REFERENCES account(id) ON DELETE CASCADE,
    quiz_id bigint NOT NULL REFERENCES lesson_quiz(id),
    answers jsonb NOT NULL,
    correct_count integer NOT NULL CHECK (correct_count >= 0),
    best_count integer NOT NULL CHECK (best_count >= correct_count),
    attempts integer NOT NULL DEFAULT 1 CHECK (attempts > 0),
    submitted_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (user_id, quiz_id)
);

CREATE TABLE author_proposal (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    author_id bigint NOT NULL REFERENCES account(id),
    lesson_id bigint NOT NULL REFERENCES lesson(id),
    kind text NOT NULL CHECK (kind IN ('EXERCISE','QUIZ')),
    document jsonb NOT NULL,
    revision bigint NOT NULL DEFAULT 1 CHECK (revision > 0),
    state text NOT NULL DEFAULT 'DRAFT' CHECK (state IN
      ('DRAFT','CHECKING','CHECK_FAILED','VERIFIED','IN_REVIEW','CHANGES_REQUESTED','APPROVED','PUBLISHED')),
    base_quiz_id bigint REFERENCES lesson_quiz(id),
    check_index integer NOT NULL DEFAULT 0 CHECK (check_index BETWEEN 0 AND 20),
    check_error text,
    lease_until timestamptz,
    lease_token uuid,
    exercise_id bigint UNIQUE REFERENCES exercise(id),
    quiz_id bigint UNIQUE REFERENCES lesson_quiz(id),
    updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    CHECK ((state = 'PUBLISHED') = (exercise_id IS NOT NULL OR quiz_id IS NOT NULL)),
    CHECK ((kind = 'EXERCISE' AND quiz_id IS NULL) OR (kind = 'QUIZ' AND exercise_id IS NULL))
);
CREATE INDEX author_proposal_owner_idx ON author_proposal (author_id, updated_at DESC, id DESC);
CREATE INDEX author_proposal_queue_idx ON author_proposal (state, updated_at, id);
CREATE UNIQUE INDEX author_proposal_running_idx ON author_proposal(author_id) WHERE state='CHECKING';

CREATE TABLE proposal_event (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    proposal_id bigint NOT NULL REFERENCES author_proposal(id),
    revision bigint NOT NULL,
    state text NOT NULL,
    actor_id bigint NOT NULL REFERENCES account(id),
    comment text NOT NULL DEFAULT '',
    snapshot jsonb,
    created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    UNIQUE (proposal_id, revision)
);
CREATE INDEX proposal_check_rate_idx ON proposal_event(actor_id, created_at) WHERE state='CHECKING';
