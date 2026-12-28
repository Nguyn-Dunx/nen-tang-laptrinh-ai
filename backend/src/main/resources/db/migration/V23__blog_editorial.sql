CREATE TABLE blog_post (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    slug varchar(100) UNIQUE NOT NULL,
    author_id bigint NOT NULL REFERENCES account(id),
    revision bigint NOT NULL DEFAULT 1,
    state text NOT NULL CHECK (state IN ('DRAFT','REVIEW','PUBLISHED')),
    draft jsonb NOT NULL,
    reason text,
    updated_at timestamptz NOT NULL DEFAULT now(),
    published_revision bigint
);
CREATE INDEX blog_author_idx ON blog_post(author_id,updated_at DESC);
CREATE INDEX blog_review_idx ON blog_post(state,updated_at DESC);

-- Snapshot decisions, so a later draft or rejection cannot alter public text.
CREATE TABLE blog_review (
    post_id bigint NOT NULL REFERENCES blog_post(id),
    revision bigint NOT NULL,
    reviewer_id bigint NOT NULL REFERENCES account(id),
    reviewed_at timestamptz NOT NULL DEFAULT now(),
    document jsonb NOT NULL,
    reason text,
    PRIMARY KEY (post_id,revision)
);
ALTER TABLE blog_post ADD FOREIGN KEY(id,published_revision)
    REFERENCES blog_review(post_id,revision);
