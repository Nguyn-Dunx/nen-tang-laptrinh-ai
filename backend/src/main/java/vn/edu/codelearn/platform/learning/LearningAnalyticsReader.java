package vn.edu.codelearn.platform.learning;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

@Component
public class LearningAnalyticsReader {

    private final JdbcClient jdbc;

    LearningAnalyticsReader(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public Summary summarize(int windowDays) {
        return jdbc.sql(
                        """
                SELECT (SELECT COUNT(*) FROM lesson_progress) AS total_lesson_views,
                       (SELECT COUNT(*) FROM lesson_progress WHERE completed_at IS NOT NULL) AS completed_lessons,
                       (
                           SELECT COUNT(*)
                           FROM lesson_progress
                           WHERE completed_at >= CURRENT_TIMESTAMP - (:days * interval '1 day')
                       ) AS completions_in_window,
                       (
                           SELECT COUNT(DISTINCT user_id)
                           FROM lesson_progress
                           WHERE last_viewed_at >= CURRENT_TIMESTAMP - (:days * interval '1 day')
                       ) AS active_learners_in_window,
                       (
                           SELECT COUNT(*)
                           FROM learning_path
                           WHERE published_revision IS NOT NULL
                       ) AS published_paths
                """)
                .param("days", windowDays)
                .query(
                        (row, rowNum) ->
                                new Summary(
                                        row.getLong("total_lesson_views"),
                                        row.getLong("completed_lessons"),
                                        row.getLong("completions_in_window"),
                                        row.getLong("active_learners_in_window"),
                                        row.getLong("published_paths")))
                .single();
    }

    public record Summary(
            long totalLessonViews,
            long completedLessons,
            long completionsInWindow,
            long activeLearnersInWindow,
            long publishedPaths) {}
}
