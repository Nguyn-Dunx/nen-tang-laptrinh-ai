package vn.edu.codelearn.platform.common;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class ConfigAuditRepository {

    private final JdbcClient jdbc;

    public ConfigAuditRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public void record(String scope, Long actorId, String summary) {
        jdbc.sql(
                        """
                INSERT INTO config_audit_log (scope, actor_id, summary)
                VALUES (:scope, :actorId, :summary)
                """)
                .param("scope", scope)
                .param("actorId", actorId)
                .param("summary", summary)
                .update();
    }

    public List<Entry> recent(String scope, int limit) {
        return jdbc.sql(
                        """
                SELECT log.id,
                       COALESCE(account.email, 'system') AS actor_email,
                       log.summary,
                       log.created_at
                FROM config_audit_log log
                LEFT JOIN account ON account.id = log.actor_id
                WHERE log.scope = :scope
                ORDER BY log.created_at DESC, log.id DESC
                LIMIT :limit
                """)
                .param("scope", scope)
                .param("limit", limit)
                .query(
                        (row, rowNum) -> {
                            var ts = row.getObject("created_at", OffsetDateTime.class);
                            return new Entry(
                                    row.getLong("id"),
                                    row.getString("actor_email"),
                                    row.getString("summary"),
                                    ts == null ? null : ts.toInstant());
                        })
                .list();
    }

    public record Entry(long id, String actorEmail, String summary, Instant createdAt) {}
}
