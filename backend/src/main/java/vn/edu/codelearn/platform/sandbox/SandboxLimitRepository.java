package vn.edu.codelearn.platform.sandbox;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class SandboxLimitRepository {

    private final JdbcClient jdbc;

    public SandboxLimitRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public long get(String key) {
        return jdbc.sql("SELECT value_int FROM sandbox_limit_config WHERE key = :key")
                .param("key", key)
                .query(Long.class)
                .optional()
                .orElseThrow(() -> new SandboxConfigurationException(key));
    }

    List<LimitRow> findAll() {
        return jdbc.sql(
                        """
                SELECT key, value_int, unit, updated_at
                FROM sandbox_limit_config
                ORDER BY key
                """)
                .query(
                        (row, rowNum) -> {
                            var updated = row.getObject("updated_at", OffsetDateTime.class);
                            return new LimitRow(
                                    row.getString("key"),
                                    row.getLong("value_int"),
                                    row.getString("unit"),
                                    updated == null ? null : updated.toInstant());
                        })
                .list();
    }

    void updateAll(Map<String, Long> updates) {
        updates.forEach(
                (key, value) -> {
                    int rows =
                            jdbc.sql(
                                            """
                                    UPDATE sandbox_limit_config
                                    SET value_int = :value,
                                        updated_at = CURRENT_TIMESTAMP
                                    WHERE key = :key
                                    """)
                                    .param("key", key)
                                    .param("value", value)
                                    .update();
                    if (rows == 0) {
                        throw new SandboxConfigurationException(key);
                    }
                });
    }

    record LimitRow(String key, long value, String unit, Instant updatedAt) {}
}
