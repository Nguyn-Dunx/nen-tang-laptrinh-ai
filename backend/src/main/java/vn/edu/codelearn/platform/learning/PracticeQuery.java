package vn.edu.codelearn.platform.learning;

import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class PracticeQuery {
    private final JdbcClient jdbc;

    PracticeQuery(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    record Item(
            long id,
            String title,
            String language,
            String difficulty,
            String lessonSlug,
            String lessonTitle,
            long attempts,
            boolean solved) {}

    List<Item> list(String slug, Long userId) {
        return jdbc.sql(
                        """
            SELECT e.id, e.title, e.language, e.difficulty, l.slug AS lesson_slug,
                   l.title AS lesson_title, count(s.id) AS attempts,
                   coalesce(bool_or(s.verdict = 'ACCEPTED'), false) AS solved
            FROM published_lesson l
            JOIN exercise e ON e.lesson_id = l.id
            LEFT JOIN submission s ON s.exercise_id = e.id AND s.user_id = :userId
            WHERE l.course_slug = :slug
            GROUP BY e.id, l.slug, l.title, l.position
            ORDER BY l.position, e.id
            """)
                .param("slug", slug)
                .param("userId", userId)
                .query(Item.class)
                .list();
    }
}
