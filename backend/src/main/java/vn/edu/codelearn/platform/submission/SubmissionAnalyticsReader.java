package vn.edu.codelearn.platform.submission;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

@Component
public class SubmissionAnalyticsReader {

    private static final String TOTALS_SQL =
            """
            SELECT COUNT(*) AS total,
                   COUNT(*) FILTER (
                       WHERE created_at >= CURRENT_TIMESTAMP - (:days * interval '1 day')
                   ) AS in_window,
                   COUNT(*) FILTER (WHERE verdict = 'ACCEPTED') AS accepted_total,
                   COUNT(*) FILTER (WHERE status = 'DONE') AS done_total,
                   COUNT(*) FILTER (WHERE status IN ('QUEUED', 'RUNNING')) AS pending_or_running,
                   COUNT(*) FILTER (WHERE status = 'FAILED') AS failed_total
            FROM submission
            """;

    private final JdbcClient jdbc;

    SubmissionAnalyticsReader(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public Summary summarize(int windowDays) {
        var totals =
                jdbc.sql(TOTALS_SQL)
                        .param("days", windowDays)
                        .query(SubmissionAnalyticsReader::mapTotals)
                        .single();
        return new Summary(
                totals.total(),
                totals.inWindow(),
                totals.acceptedTotal(),
                totals.doneTotal(),
                totals.acceptanceRatePercent(),
                totals.pendingOrRunning(),
                totals.failedTotal(),
                readVerdicts(),
                readDailyTrend(windowDays));
    }

    private static Totals mapTotals(ResultSet row, int rowNum) throws SQLException {
        long accepted = row.getLong("accepted_total");
        long done = row.getLong("done_total");
        Double rate = done == 0 ? null : Math.round((accepted * 1000.0) / done) / 10.0;
        return new Totals(
                row.getLong("total"),
                row.getLong("in_window"),
                accepted,
                done,
                rate,
                row.getLong("pending_or_running"),
                row.getLong("failed_total"));
    }

    private List<VerdictCount> readVerdicts() {
        return jdbc.sql(
                        """
                SELECT v.verdict, COUNT(s.id) AS count
                FROM (
                    VALUES
                        ('ACCEPTED', 1),
                        ('WRONG_ANSWER', 2),
                        ('TIME_LIMIT', 3),
                        ('MEMORY_LIMIT', 4),
                        ('RUNTIME_ERROR', 5),
                        ('COMPILE_ERROR', 6)
                ) AS v(verdict, sort_order)
                LEFT JOIN submission s ON s.verdict = v.verdict
                GROUP BY v.verdict, v.sort_order
                ORDER BY v.sort_order
                """)
                .query(
                        (row, rowNum) ->
                                new VerdictCount(row.getString("verdict"), row.getLong("count")))
                .list();
    }

    private List<DailyPoint> readDailyTrend(int windowDays) {
        return jdbc.sql(
                        """
                SELECT to_char(days.day, 'YYYY-MM-DD') AS day,
                       COUNT(s.id) AS total,
                       COUNT(s.id) FILTER (WHERE s.verdict = 'ACCEPTED') AS accepted
                FROM generate_series(
                    (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date - (:days - 1) * interval '1 day',
                    (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date,
                    interval '1 day'
                ) AS days(day)
                LEFT JOIN submission s
                  ON (s.created_at AT TIME ZONE 'UTC')::date = days.day::date
                GROUP BY days.day
                ORDER BY days.day
                """)
                .param("days", windowDays)
                .query(
                        (row, rowNum) ->
                                new DailyPoint(
                                        row.getString("day"),
                                        row.getLong("total"),
                                        row.getLong("accepted")))
                .list();
    }

    private record Totals(
            long total,
            long inWindow,
            long acceptedTotal,
            long doneTotal,
            Double acceptanceRatePercent,
            long pendingOrRunning,
            long failedTotal) {}

    public record VerdictCount(String verdict, long count) {}

    public record DailyPoint(String day, long total, long accepted) {}

    public record Summary(
            long total,
            long inWindow,
            long acceptedTotal,
            long doneTotal,
            Double acceptanceRatePercent,
            long pendingOrRunning,
            long failedTotal,
            List<VerdictCount> verdictBreakdown,
            List<DailyPoint> dailyTrend) {}
}
