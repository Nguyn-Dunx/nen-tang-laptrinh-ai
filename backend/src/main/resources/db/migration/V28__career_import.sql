-- Only fingerprints, counts and slugs. Never persist uploaded files in the log.
CREATE TABLE career_import (
    ticket uuid PRIMARY KEY,
    actor bigint REFERENCES account(id) ON DELETE SET NULL,
    fingerprint char(64) NOT NULL,
    slugs text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    applied_at timestamptz,
    courses int NOT NULL,
    lessons int NOT NULL,
    exercises int NOT NULL,
    drafts int NOT NULL
);
CREATE INDEX career_import_recent ON career_import(applied_at DESC) WHERE applied_at IS NOT NULL;
CREATE INDEX career_import_pending ON career_import(created_at) WHERE applied_at IS NULL;
