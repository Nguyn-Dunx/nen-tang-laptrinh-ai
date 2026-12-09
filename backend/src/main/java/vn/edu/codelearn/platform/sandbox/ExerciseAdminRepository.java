package vn.edu.codelearn.platform.sandbox;

import java.sql.Types;
import java.util.Locale;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import vn.edu.codelearn.platform.sandbox.ExerciseAdminViews.AdminExerciseItem;
import vn.edu.codelearn.platform.sandbox.ExerciseAdminViews.AdminExercisePage;

@Repository
class ExerciseAdminRepository {

    private static final String FILTER =
            """
            FROM exercise e
            JOIN lesson l ON l.id = e.lesson_id
            JOIN course c ON c.id = l.course_id
            WHERE (CAST(:courseSlug AS varchar) IS NULL OR c.slug = :courseSlug)
              AND (CAST(:lessonSlug AS varchar) IS NULL OR l.slug = :lessonSlug)
              AND (CAST(:query AS varchar) IS NULL
                   OR strpos(lower(e.title), :query) > 0
                   OR strpos(lower(l.title), :query) > 0
                   OR strpos(lower(c.title), :query) > 0)
            """;

    private static final RowMapper<AdminExerciseItem> ITEM =
            (row, index) ->
                    new AdminExerciseItem(
                            row.getLong("id"),
                            row.getString("title"),
                            row.getString("language"),
                            row.getString("difficulty"),
                            row.getString("course_slug"),
                            row.getString("course_title"),
                            row.getString("lesson_slug"),
                            row.getString("lesson_title"),
                            row.getBoolean("published"));

    private final JdbcClient jdbc;

    ExerciseAdminRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    AdminExercisePage list(String courseSlug, String lessonSlug, String query, int page, int size) {
        String normalized = normalizeQuery(query);
        var items =
                filteredQuery(
                                """
                        SELECT e.id, e.title, e.language, e.difficulty,
                               c.slug AS course_slug, c.title AS course_title,
                               l.slug AS lesson_slug, l.title AS lesson_title,
                               (c.published_at IS NOT NULL AND l.published_at IS NOT NULL) AS published
                        """
                                        + FILTER
                                        + " ORDER BY c.slug, l.position, e.id OFFSET :offset LIMIT :size",
                                courseSlug,
                                lessonSlug,
                                normalized)
                        .param("offset", (long) page * size)
                        .param("size", size)
                        .query(ITEM)
                        .list();
        long total =
                filteredQuery("SELECT count(*) " + FILTER, courseSlug, lessonSlug, normalized)
                        .query(Long.class)
                        .single();
        return new AdminExercisePage(items, page, size, total);
    }

    private JdbcClient.StatementSpec filteredQuery(
            String sql, String courseSlug, String lessonSlug, String normalizedQuery) {
        return jdbc.sql(sql)
                .param("courseSlug", courseSlug, Types.VARCHAR)
                .param("lessonSlug", lessonSlug, Types.VARCHAR)
                .param("query", normalizedQuery, Types.VARCHAR);
    }

    private static String normalizeQuery(String query) {
        if (query == null) {
            return null;
        }
        String stripped = query.strip();
        return stripped.isEmpty() ? null : stripped.toLowerCase(Locale.ROOT);
    }
}
