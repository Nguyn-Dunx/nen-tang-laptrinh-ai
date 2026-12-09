CREATE TABLE tutor_config (
    id smallint PRIMARY KEY CHECK (id = 1),
    enabled boolean,
    provider text CHECK (
        provider IS NULL OR provider IN ('OPENAI', 'AZURE_OPENAI', 'OPENAI_COMPATIBLE')
    ),
    api_base_url text,
    model text,
    api_key text,
    system_prompt text,
    max_per_minute integer CHECK (max_per_minute IS NULL OR max_per_minute BETWEEN 1 AND 120),
    max_per_user_day integer CHECK (max_per_user_day IS NULL OR max_per_user_day BETWEEN 1 AND 10000),
    max_total_per_day integer CHECK (max_total_per_day IS NULL OR max_total_per_day BETWEEN 1 AND 1000000),
    max_output_tokens integer CHECK (max_output_tokens IS NULL OR max_output_tokens BETWEEN 100 AND 8192),
    request_timeout_seconds integer CHECK (
        request_timeout_seconds IS NULL OR request_timeout_seconds BETWEEN 5 AND 120
    ),
    tier2_threshold integer CHECK (tier2_threshold IS NULL OR tier2_threshold BETWEEN 1 AND 50),
    tier3_threshold integer CHECK (tier3_threshold IS NULL OR tier3_threshold BETWEEN 1 AND 50),
    solution_unlock_threshold integer CHECK (
        solution_unlock_threshold IS NULL OR solution_unlock_threshold BETWEEN 1 AND 100
    ),
    updated_by bigint REFERENCES account (id) ON DELETE SET NULL,
    updated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (tier2_threshold IS NULL OR tier3_threshold IS NULL OR tier3_threshold >= tier2_threshold),
    CHECK (
        tier3_threshold IS NULL
        OR solution_unlock_threshold IS NULL
        OR solution_unlock_threshold >= tier3_threshold
    )
);

INSERT INTO tutor_config (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

CREATE TABLE config_audit_log (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    scope text NOT NULL CHECK (scope IN ('TUTOR', 'SANDBOX')),
    actor_id bigint REFERENCES account (id) ON DELETE SET NULL,
    summary text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX config_audit_log_scope_idx ON config_audit_log (scope, created_at DESC);
