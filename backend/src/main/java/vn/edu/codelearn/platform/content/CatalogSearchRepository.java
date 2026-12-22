package vn.edu.codelearn.platform.content;

import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class CatalogSearchRepository {
    private final JdbcClient jdbc;

    CatalogSearchRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    List<CatalogSearch.Item> search(String query, CatalogSearch.Type type, int limit, int offset) {
        return jdbc.sql(
                        """
                WITH catalog AS (
                    SELECT 'COURSE' AS kind, title, slug AS course_slug, NULL::text AS lesson_slug, NULL::bigint AS exercise_id
                    FROM course WHERE published_at IS NOT NULL
                    UNION ALL
                    SELECT 'LESSON', title, course_slug, slug, NULL::bigint FROM published_lesson
                    UNION ALL
                    SELECT 'EXERCISE', exercise.title, lesson.course_slug, lesson.slug, exercise.id
                    FROM exercise JOIN published_lesson lesson ON lesson.id = exercise.lesson_id
                )
                SELECT kind, title, course_slug, lesson_slug, exercise_id FROM catalog
                WHERE (:kind = '' OR kind = :kind) AND strpos(lower(title), lower(:query)) > 0
                ORDER BY (lower(title) = lower(:query)) DESC,
                         strpos(lower(title), lower(:query)), lower(title), kind, course_slug, lesson_slug, exercise_id
                LIMIT :limit OFFSET :offset
                """)
                .param("query", query)
                .param("kind", type == null ? "" : type.name())
                .param("limit", limit)
                .param("offset", offset)
                .query(
                        (row, index) ->
                                new CatalogSearch.Item(
                                        CatalogSearch.Type.valueOf(row.getString("kind")),
                                        row.getString("title"),
                                        row.getString("course_slug"),
                                        row.getString("lesson_slug"),
                                        row.getObject("exercise_id", Long.class)))
                .list();
    }
}
