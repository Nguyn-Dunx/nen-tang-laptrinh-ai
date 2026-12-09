package vn.edu.codelearn.platform.identity;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

@Component
public class IdentityAnalyticsReader {

    private final JdbcClient jdbc;

    IdentityAnalyticsReader(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public Summary summarize(int windowDays) {
        return jdbc.sql(
                        """
                SELECT COUNT(*) AS total,
                       COUNT(*) FILTER (WHERE email_verified_at IS NOT NULL) AS verified,
                       COUNT(*) FILTER (WHERE role = 'LEARNER') AS learners,
                       COUNT(*) FILTER (WHERE role = 'AUTHOR') AS authors,
                       COUNT(*) FILTER (WHERE role = 'ADMIN') AS admins,
                       COUNT(*) FILTER (
                           WHERE created_at >= CURRENT_TIMESTAMP - (:days * interval '1 day')
                       ) AS new_in_window
                FROM account
                """)
                .param("days", windowDays)
                .query(
                        (row, rowNum) ->
                                new Summary(
                                        row.getLong("total"),
                                        row.getLong("verified"),
                                        row.getLong("learners"),
                                        row.getLong("authors"),
                                        row.getLong("admins"),
                                        row.getLong("new_in_window")))
                .single();
    }

    public record Summary(
            long total,
            long verified,
            long learners,
            long authors,
            long admins,
            long newInWindow) {}
}
