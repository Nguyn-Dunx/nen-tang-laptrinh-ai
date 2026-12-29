package vn.edu.codelearn.platform.tutor;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class TutorConfigRepository {

    private final JdbcClient jdbc;

    TutorConfigRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    void lockForUpdate() {
        jdbc.sql("SELECT id FROM tutor_config WHERE id=1 FOR UPDATE").query(Integer.class).single();
    }

    Optional<StoredRow> load() {
        return jdbc.sql(
                        """
                SELECT cfg.enabled,
                       cfg.provider,
                       cfg.api_base_url,
                       cfg.model,
                       cfg.api_key,
                       cfg.system_prompt,
                       cfg.max_per_minute,
                       cfg.max_per_user_day,
                       cfg.max_total_per_day,
                       cfg.max_output_tokens,
                       cfg.request_timeout_seconds,
                       cfg.tier2_threshold,
                       cfg.tier3_threshold,
                       cfg.solution_unlock_threshold,
                       cfg.updated_at,
                       actor.email AS updated_by_email
                FROM tutor_config cfg
                LEFT JOIN account actor ON actor.id = cfg.updated_by
                WHERE cfg.id = 1
                """)
                .query(TutorConfigRepository::mapRow)
                .optional();
    }

    private static final String SAVE_SQL =
            """
            INSERT INTO tutor_config (
                id, enabled, provider, api_base_url, model, api_key, system_prompt,
                max_per_minute, max_per_user_day, max_total_per_day,
                max_output_tokens, request_timeout_seconds,
                tier2_threshold, tier3_threshold, solution_unlock_threshold,
                updated_by, updated_at
            ) VALUES (
                1, :enabled, :provider, :apiBaseUrl, :model, :apiKey, :systemPrompt,
                :maxPerMinute, :maxPerUserDay, :maxTotalPerDay,
                :maxOutputTokens, :requestTimeoutSeconds,
                :tier2Threshold, :tier3Threshold, :solutionUnlockThreshold,
                :updatedBy, CURRENT_TIMESTAMP
            )
            ON CONFLICT (id) DO UPDATE SET
                enabled = EXCLUDED.enabled,
                provider = EXCLUDED.provider,
                api_base_url = EXCLUDED.api_base_url,
                model = EXCLUDED.model,
                api_key = EXCLUDED.api_key,
                system_prompt = EXCLUDED.system_prompt,
                max_per_minute = EXCLUDED.max_per_minute,
                max_per_user_day = EXCLUDED.max_per_user_day,
                max_total_per_day = EXCLUDED.max_total_per_day,
                max_output_tokens = EXCLUDED.max_output_tokens,
                request_timeout_seconds = EXCLUDED.request_timeout_seconds,
                tier2_threshold = EXCLUDED.tier2_threshold,
                tier3_threshold = EXCLUDED.tier3_threshold,
                solution_unlock_threshold = EXCLUDED.solution_unlock_threshold,
                updated_by = EXCLUDED.updated_by,
                updated_at = CURRENT_TIMESTAMP
            """;

    void save(StoredUpdate update) {
        jdbc.sql(SAVE_SQL)
                .param("enabled", update.enabled())
                .param("provider", update.provider())
                .param("apiBaseUrl", update.apiBaseUrl())
                .param("model", update.model())
                .param("apiKey", update.apiKey())
                .param("systemPrompt", update.systemPrompt())
                .param("maxPerMinute", update.maxPerMinute())
                .param("maxPerUserDay", update.maxPerUserDay())
                .param("maxTotalPerDay", update.maxTotalPerDay())
                .param("maxOutputTokens", update.maxOutputTokens())
                .param("requestTimeoutSeconds", update.requestTimeoutSeconds())
                .param("tier2Threshold", update.tier2Threshold())
                .param("tier3Threshold", update.tier3Threshold())
                .param("solutionUnlockThreshold", update.solutionUnlockThreshold())
                .param("updatedBy", update.updatedBy())
                .update();
    }

    private static StoredRow mapRow(ResultSet row, int rowNum) throws SQLException {
        return new StoredRow(
                row.getObject("enabled", Boolean.class),
                row.getString("provider"),
                row.getString("api_base_url"),
                row.getString("model"),
                row.getString("api_key"),
                row.getString("system_prompt"),
                row.getObject("max_per_minute", Integer.class),
                row.getObject("max_per_user_day", Integer.class),
                row.getObject("max_total_per_day", Integer.class),
                row.getObject("max_output_tokens", Integer.class),
                row.getObject("request_timeout_seconds", Integer.class),
                row.getObject("tier2_threshold", Integer.class),
                row.getObject("tier3_threshold", Integer.class),
                row.getObject("solution_unlock_threshold", Integer.class),
                toInstant(row.getObject("updated_at", OffsetDateTime.class)),
                row.getString("updated_by_email"));
    }

    private static Instant toInstant(OffsetDateTime value) {
        return value == null ? null : value.toInstant();
    }

    record StoredRow(
            Boolean enabled,
            String provider,
            String apiBaseUrl,
            String model,
            String apiKey,
            String systemPrompt,
            Integer maxPerMinute,
            Integer maxPerUserDay,
            Integer maxTotalPerDay,
            Integer maxOutputTokens,
            Integer requestTimeoutSeconds,
            Integer tier2Threshold,
            Integer tier3Threshold,
            Integer solutionUnlockThreshold,
            Instant updatedAt,
            String updatedByEmail) {}

    record StoredUpdate(
            Boolean enabled,
            String provider,
            String apiBaseUrl,
            String model,
            String apiKey,
            String systemPrompt,
            Integer maxPerMinute,
            Integer maxPerUserDay,
            Integer maxTotalPerDay,
            Integer maxOutputTokens,
            Integer requestTimeoutSeconds,
            Integer tier2Threshold,
            Integer tier3Threshold,
            Integer solutionUnlockThreshold,
            Long updatedBy) {}
}
