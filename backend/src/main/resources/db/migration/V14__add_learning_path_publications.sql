CREATE TABLE learning_path (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    slug varchar(100) NOT NULL UNIQUE,
    draft_document jsonb NOT NULL,
    revision bigint NOT NULL DEFAULT 1 CHECK (revision > 0),
    published_revision bigint,
    updated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE learning_path_release (
    path_id bigint NOT NULL REFERENCES learning_path (id),
    revision bigint NOT NULL CHECK (revision > 0),
    document jsonb NOT NULL,
    published_by bigint NOT NULL REFERENCES account (id),
    published_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (path_id, revision)
);

ALTER TABLE learning_path ADD CONSTRAINT learning_path_current_release_fk
    FOREIGN KEY (id, published_revision) REFERENCES learning_path_release (path_id, revision);

CREATE TABLE learning_path_node_identity (
    path_id bigint NOT NULL REFERENCES learning_path (id),
    node_id varchar(80) NOT NULL,
    resource jsonb NOT NULL,
    PRIMARY KEY (path_id, node_id)
);

CREATE TABLE learning_path_placement_attempt (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    path_id bigint NOT NULL,
    revision bigint NOT NULL,
    user_id bigint NOT NULL REFERENCES account (id) ON DELETE CASCADE,
    percent integer NOT NULL CHECK (percent BETWEEN 0 AND 100),
    recommended_level text NOT NULL CHECK (
        recommended_level IN ('BEGINNER', 'FOUNDATION', 'INTERMEDIATE', 'ADVANCED', 'SENIOR')
    ),
    start_node_id varchar(80),
    submitted_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (path_id, revision) REFERENCES learning_path_release (path_id, revision),
    FOREIGN KEY (path_id, start_node_id) REFERENCES learning_path_node_identity (path_id, node_id)
);

CREATE INDEX learning_path_attempt_owner_idx
    ON learning_path_placement_attempt (user_id, path_id, id DESC);
