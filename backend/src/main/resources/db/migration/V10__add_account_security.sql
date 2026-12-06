ALTER TABLE account
    ADD COLUMN email_verified_at timestamptz,
    ADD COLUMN credential_version bigint NOT NULL DEFAULT 0 CHECK (credential_version >= 0);

CREATE TABLE account_action_token (
    account_id bigint NOT NULL REFERENCES account (id) ON DELETE CASCADE,
    purpose varchar(20) NOT NULL CHECK (purpose IN ('VERIFY_EMAIL', 'RESET_PASSWORD')),
    token_hash varchar(64) NOT NULL,
    expires_at timestamptz NOT NULL,
    PRIMARY KEY (account_id, purpose),
    UNIQUE (purpose, token_hash)
);
