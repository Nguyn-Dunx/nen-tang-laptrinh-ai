ALTER TABLE sandbox_limit_config
    DROP CONSTRAINT sandbox_limit_config_key_check;

ALTER TABLE sandbox_limit_config
    ADD CONSTRAINT sandbox_limit_config_key_check
        CHECK (
            key IN (
                'submit_rate_max',
                'submit_rate_window_seconds',
                'code_size_max_bytes',
                'time_limit_ms',
                'wall_time_limit_ms',
                'cpu_extra_time_ms',
                'memory_limit_kb',
                'max_processes',
                'max_pending_per_user',
                'max_file_size_kb',
                'max_output_bytes',
                'max_attempts',
                'stuck_timeout_seconds',
                'retry_backoff_seconds',
                'poll_timeout_seconds',
                'recovery_batch_size',
                'trial_rate_max',
                'trial_rate_window_seconds',
                'trial_max_tests',
                'trial_max_pending_per_user',
                'trial_retention_hours'
            )
        );

CREATE TABLE trial_run (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id bigint NOT NULL REFERENCES account (id) ON DELETE CASCADE,
    exercise_id bigint NOT NULL REFERENCES exercise (id) ON DELETE CASCADE,
    language text NOT NULL,
    source_code text NOT NULL,
    status text NOT NULL CHECK (status IN ('QUEUED', 'RUNNING', 'DONE', 'FAILED')),
    attempt_count integer NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
    lease_expires_at timestamptz,
    retry_after timestamptz,
    error_message text,
    created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    status_updated_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    finished_at timestamptz
);

CREATE TABLE trial_run_test_result (
    trial_run_id bigint NOT NULL REFERENCES trial_run (id) ON DELETE CASCADE,
    test_case_id bigint NOT NULL REFERENCES test_case (id) ON DELETE CASCADE,
    position integer NOT NULL,
    passed boolean NOT NULL,
    verdict text NOT NULL CHECK (
        verdict IN (
            'ACCEPTED', 'WRONG_ANSWER', 'TIME_LIMIT', 'MEMORY_LIMIT', 'RUNTIME_ERROR', 'COMPILE_ERROR'
        )
    ),
    time_ms integer,
    memory_kb integer,
    actual_output text,
    PRIMARY KEY (trial_run_id, test_case_id),
    CHECK (passed = (verdict = 'ACCEPTED'))
);

CREATE INDEX idx_trial_run_pending_user
    ON trial_run (user_id)
    WHERE status IN ('QUEUED', 'RUNNING');
CREATE INDEX idx_trial_run_stuck
    ON trial_run (status_updated_at)
    WHERE status IN ('QUEUED', 'RUNNING');
CREATE INDEX idx_trial_run_created
    ON trial_run (created_at);

INSERT INTO sandbox_limit_config (key, value_int, unit) VALUES
    ('trial_rate_max', 10, 'count'),
    ('trial_rate_window_seconds', 60, 'seconds'),
    ('trial_max_tests', 3, 'count'),
    ('trial_max_pending_per_user', 1, 'count'),
    ('trial_retention_hours', 24, 'hours')
ON CONFLICT (key) DO NOTHING;
