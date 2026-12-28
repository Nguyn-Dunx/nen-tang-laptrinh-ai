CREATE TABLE external_login (
    provider text NOT NULL CHECK(provider IN ('github','google')),
    subject text NOT NULL,
    account_id bigint NOT NULL REFERENCES account(id) ON DELETE CASCADE,
    PRIMARY KEY(provider,subject),
    UNIQUE(account_id,provider)
);
