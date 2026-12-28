-- A concurrent checklist write must block deletion, never cascade to learner data.
ALTER TABLE career_check DROP CONSTRAINT career_check_stage_id_fkey;
ALTER TABLE career_check ADD CONSTRAINT career_check_stage_id_fkey
    FOREIGN KEY(stage_id) REFERENCES career_stage(id) ON DELETE RESTRICT;

-- Preserve only an audit trail and a revision floor if a slug is reused.
CREATE TABLE career_deletion (
    slug varchar(40) NOT NULL,
    revision int NOT NULL,
    actor bigint REFERENCES account(id) ON DELETE SET NULL,
    deleted_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY (slug, revision)
);
