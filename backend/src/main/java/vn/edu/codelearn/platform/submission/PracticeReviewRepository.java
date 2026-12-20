package vn.edu.codelearn.platform.submission;

import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class PracticeReviewRepository {

    private static final String GRADED =
            """
            WITH graded AS (
                SELECT s.exercise_id, count(*) AS attempts,
                       bool_or(s.verdict = 'ACCEPTED') AS solved,
                       max(s.created_at) AS last_attempt
                FROM submission s
                JOIN exercise e ON e.id = s.exercise_id
                JOIN published_lesson l ON l.id = e.lesson_id
                WHERE s.user_id = :userId AND s.status = 'DONE'
                GROUP BY s.exercise_id
            )
            """;

    private final JdbcClient jdbc;

    PracticeReviewRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    Totals totals(long userId) {
        return jdbc.sql(
                        GRADED
                                + """
                    SELECT count(*) FILTER (WHERE solved) AS solved,
                           count(*) FILTER (WHERE NOT solved) AS remaining
                    FROM graded
                    """)
                .param("userId", userId)
                .query((row, index) -> new Totals(row.getLong("solved"), row.getLong("remaining")))
                .single();
    }

    List<PracticeReviewService.Item> items(long userId, long offset, int size) {
        return jdbc.sql(
                        GRADED
                                + """
                    SELECT e.id, e.title, l.course_slug, l.slug, l.title AS lesson_title, g.attempts,
                           (SELECT s.verdict FROM submission s
                            WHERE s.user_id = :userId AND s.exercise_id = e.id AND s.status = 'DONE'
                            ORDER BY s.created_at DESC, s.id DESC LIMIT 1) AS verdict
                    FROM graded g
                    JOIN exercise e ON e.id = g.exercise_id
                    JOIN published_lesson l ON l.id = e.lesson_id
                    WHERE NOT g.solved
                    ORDER BY g.last_attempt DESC, e.id DESC
                    LIMIT :size OFFSET :offset
                    """)
                .param("userId", userId)
                .param("size", size)
                .param("offset", offset)
                .query(
                        (row, index) ->
                                new PracticeReviewService.Item(
                                        row.getLong("id"),
                                        row.getString("title"),
                                        row.getString("course_slug"),
                                        row.getString("slug"),
                                        row.getString("lesson_title"),
                                        row.getLong("attempts"),
                                        row.getString("verdict")))
                .list();
    }

    record Totals(long solved, long needsReview) {}
}
