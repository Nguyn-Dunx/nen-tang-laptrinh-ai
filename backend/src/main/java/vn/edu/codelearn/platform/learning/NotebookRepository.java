package vn.edu.codelearn.platform.learning;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import vn.edu.codelearn.platform.learning.NotebookViews.Entry;
import vn.edu.codelearn.platform.learning.NotebookViews.Summary;

@Repository
class NotebookRepository {
    private final JdbcClient jdbc;

    NotebookRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    Optional<Target> lookup(long userId, String courseSlug, String lessonSlug) {
        return jdbc.sql(
                        """
            SELECT l.id, n.bookmarked, n.note, n.revision
            FROM published_lesson l
            LEFT JOIN lesson_notebook n ON n.lesson_id = l.id AND n.user_id = :userId
            WHERE l.course_slug = :courseSlug AND l.slug = :lessonSlug
            """)
                .param("userId", userId)
                .param("courseSlug", courseSlug)
                .param("lessonSlug", lessonSlug)
                .query(
                        (row, index) ->
                                new Target(
                                        row.getLong("id"),
                                        row.getObject("revision") == null
                                                ? Entry.EMPTY
                                                : entry(row)))
                .optional();
    }

    Optional<Entry> write(long userId, long lessonId, Entry next) {
        // Check the revision in SQL as well as in the service to cover concurrent saves.
        String sql =
                next.revision() == null
                        ? """
            INSERT INTO lesson_notebook (user_id, lesson_id, bookmarked, note)
            VALUES (:userId, :lessonId, :bookmarked, :note)
            ON CONFLICT (user_id, lesson_id) DO NOTHING
            RETURNING bookmarked, note, revision
            """
                        : """
            UPDATE lesson_notebook
            SET bookmarked = :bookmarked, note = :note, revision = DEFAULT, updated_at = DEFAULT
            WHERE user_id = :userId AND lesson_id = :lessonId AND revision = :revision
            RETURNING bookmarked, note, revision
            """;
        var statement =
                jdbc.sql(sql)
                        .param("userId", userId)
                        .param("lessonId", lessonId)
                        .param("bookmarked", next.bookmarked())
                        .param("note", next.note());
        if (next.revision() != null) {
            statement.param("revision", next.revision());
        }
        return statement.query((row, index) -> entry(row)).optional();
    }

    boolean delete(long userId, long lessonId, UUID revision) {
        return jdbc.sql(
                                """
            DELETE FROM lesson_notebook
            WHERE user_id = :userId AND lesson_id = :lessonId AND revision = :revision
            """)
                        .param("userId", userId)
                        .param("lessonId", lessonId)
                        .param("revision", revision)
                        .update()
                == 1;
    }

    long count(long userId) {
        return jdbc.sql(
                        """
            SELECT count(*) FROM lesson_notebook n
            JOIN published_lesson l ON l.id = n.lesson_id WHERE n.user_id = :userId
            """)
                .param("userId", userId)
                .query(Long.class)
                .single();
    }

    List<Summary> list(long userId, long offset, int size) {
        return jdbc.sql(
                        """
            SELECT l.course_slug, c.title AS course_title, l.slug, l.title,
                   n.bookmarked, n.note <> '' AS has_note
            FROM lesson_notebook n
            JOIN published_lesson l ON l.id = n.lesson_id
            JOIN course c ON c.id = l.course_id
            WHERE n.user_id = :userId
            ORDER BY n.updated_at DESC, n.lesson_id DESC
            LIMIT :size OFFSET :offset
            """)
                .param("userId", userId)
                .param("size", size)
                .param("offset", offset)
                .query(
                        (row, index) ->
                                new Summary(
                                        row.getString("course_slug"),
                                        row.getString("course_title"),
                                        row.getString("slug"),
                                        row.getString("title"),
                                        row.getBoolean("bookmarked"),
                                        row.getBoolean("has_note")))
                .list();
    }

    private static Entry entry(ResultSet row) throws SQLException {
        return new Entry(
                row.getBoolean("bookmarked"),
                row.getString("note"),
                row.getObject("revision", UUID.class));
    }

    record Target(long lessonId, Entry entry) {}
}
