package vn.edu.codelearn.platform.content;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

@Component
public class ContentAnalyticsReader {

    private final JdbcClient jdbc;

    ContentAnalyticsReader(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public Summary summarize() {
        return jdbc.sql(
                        """
                SELECT (SELECT COUNT(*) FROM course WHERE published_at IS NOT NULL) AS published_courses,
                       (SELECT COUNT(*) FROM course WHERE published_at IS NULL) AS draft_courses,
                       (SELECT COUNT(*) FROM lesson WHERE published_at IS NOT NULL) AS published_lessons,
                       (SELECT COUNT(*) FROM lesson_review WHERE status = 'IN_REVIEW') AS pending_reviews
                """)
                .query(
                        (row, rowNum) ->
                                new Summary(
                                        row.getLong("published_courses"),
                                        row.getLong("draft_courses"),
                                        row.getLong("published_lessons"),
                                        row.getLong("pending_reviews")))
                .single();
    }

    public record Summary(
            long publishedCourses, long draftCourses, long publishedLessons, long pendingReviews) {}
}
