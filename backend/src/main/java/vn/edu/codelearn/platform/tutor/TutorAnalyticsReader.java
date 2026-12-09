package vn.edu.codelearn.platform.tutor;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

@Component
public class TutorAnalyticsReader {

    private static final String TOTALS_SQL =
            """
            SELECT COUNT(*) FILTER (WHERE outcome = 'SUCCESS') AS total_questions,
                   COUNT(*) FILTER (
                       WHERE outcome = 'SUCCESS'
                         AND created_at >= CURRENT_TIMESTAMP - (:days * interval '1 day')
                   ) AS questions_in_window,
                   COUNT(*) FILTER (WHERE outcome = 'PROVIDER_ERROR') AS provider_errors,
                   COALESCE(SUM(input_tokens), 0) AS total_input_tokens,
                   COALESCE(SUM(output_tokens), 0) AS total_output_tokens,
                   COALESCE(ROUND(AVG(latency_ms) FILTER (WHERE outcome = 'SUCCESS')), 0) AS avg_latency_ms,
                   COUNT(*) FILTER (WHERE feedback = 'HELPFUL') AS helpful_count,
                   COUNT(*) FILTER (WHERE feedback = 'NOT_HELPFUL') AS not_helpful_count
            FROM tutor_interaction
            """;

    private final JdbcClient jdbc;

    TutorAnalyticsReader(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public Summary summarize(int windowDays) {
        var totals =
                jdbc.sql(TOTALS_SQL)
                        .param("days", windowDays)
                        .query(TutorAnalyticsReader::mapTotals)
                        .single();
        return new Summary(
                totals.totalQuestions(),
                totals.questionsInWindow(),
                totals.providerErrors(),
                totals.totalInputTokens(),
                totals.totalOutputTokens(),
                totals.avgLatencyMs(),
                totals.helpfulCount(),
                totals.notHelpfulCount(),
                totals.ratedCount(),
                totals.helpfulRatePercent(),
                readHintLevels(),
                readDailyTrend(windowDays));
    }

    private static Totals mapTotals(ResultSet row, int rowNum) throws SQLException {
        long helpful = row.getLong("helpful_count");
        long notHelpful = row.getLong("not_helpful_count");
        long rated = helpful + notHelpful;
        Double rate = rated == 0 ? null : Math.round((helpful * 1000.0) / rated) / 10.0;
        return new Totals(
                row.getLong("total_questions"),
                row.getLong("questions_in_window"),
                row.getLong("provider_errors"),
                row.getLong("total_input_tokens"),
                row.getLong("total_output_tokens"),
                row.getLong("avg_latency_ms"),
                helpful,
                notHelpful,
                rated,
                rate);
    }

    private List<HintTierCount> readHintLevels() {
        return jdbc.sql(
                        """
                SELECT tier.hint_level,
                       COUNT(interaction.id) AS count
                FROM (VALUES (1), (2), (3)) AS tier(hint_level)
                LEFT JOIN tutor_interaction interaction
                  ON interaction.hint_level = tier.hint_level
                 AND interaction.outcome = 'SUCCESS'
                GROUP BY tier.hint_level
                ORDER BY tier.hint_level
                """)
                .query(
                        (row, rowNum) ->
                                new HintTierCount(row.getInt("hint_level"), row.getLong("count")))
                .list();
    }

    private List<DailyPoint> readDailyTrend(int windowDays) {
        return jdbc.sql(
                        """
                SELECT to_char(days.day, 'YYYY-MM-DD') AS day,
                       COUNT(interaction.id) FILTER (WHERE interaction.outcome = 'SUCCESS') AS total,
                       COUNT(interaction.id) FILTER (WHERE interaction.feedback = 'HELPFUL') AS helpful,
                       COUNT(interaction.id) FILTER (WHERE interaction.feedback = 'NOT_HELPFUL') AS not_helpful
                FROM generate_series(
                    (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date - (:days - 1) * interval '1 day',
                    (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date,
                    interval '1 day'
                ) AS days(day)
                LEFT JOIN tutor_interaction interaction
                  ON (interaction.created_at AT TIME ZONE 'UTC')::date = days.day::date
                GROUP BY days.day
                ORDER BY days.day
                """)
                .param("days", windowDays)
                .query(
                        (row, rowNum) ->
                                new DailyPoint(
                                        row.getString("day"),
                                        row.getLong("total"),
                                        row.getLong("helpful"),
                                        row.getLong("not_helpful")))
                .list();
    }

    private record Totals(
            long totalQuestions,
            long questionsInWindow,
            long providerErrors,
            long totalInputTokens,
            long totalOutputTokens,
            long avgLatencyMs,
            long helpfulCount,
            long notHelpfulCount,
            long ratedCount,
            Double helpfulRatePercent) {}

    public record HintTierCount(int hintLevel, long count) {}

    public record DailyPoint(String day, long total, long helpful, long notHelpful) {}

    public record Summary(
            long totalQuestions,
            long questionsInWindow,
            long providerErrors,
            long totalInputTokens,
            long totalOutputTokens,
            long avgLatencyMs,
            long helpfulCount,
            long notHelpfulCount,
            long ratedCount,
            Double helpfulRatePercent,
            List<HintTierCount> hintLevelBreakdown,
            List<DailyPoint> dailyTrend) {}
}
