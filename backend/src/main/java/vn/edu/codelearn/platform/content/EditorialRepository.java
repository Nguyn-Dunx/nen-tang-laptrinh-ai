package vn.edu.codelearn.platform.content;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import vn.edu.codelearn.platform.identity.CurrentUser.Actor;

@Repository
class EditorialRepository {

    private static final String FIND_DRAFT =
            """
            SELECT draft.*, course.slug AS course_slug FROM lesson_draft draft
            JOIN course ON course.id = draft.course_id
            """;
    private static final String ACCESS_COURSE =
            """
            WHERE (:admin OR EXISTS (
                SELECT 1 FROM course_author_assignment assignment
                JOIN account ON account.id = assignment.author_id AND account.role = 'AUTHOR'
                WHERE assignment.course_id = course.id AND assignment.author_id = :userId
            ))
            """;
    private static final String DRAFT_OWNER =
            """
            WHERE draft.course_id = :course AND (:admin OR draft.author_id = :userId)
            """;
    private static final RowMapper<EditorialViews.Draft> DRAFT =
            (row, index) ->
                    new EditorialViews.Draft(
                            row.getLong("id"),
                            row.getLong("course_id"),
                            row.getString("course_slug"),
                            row.getLong("author_id"),
                            row.getString("slug"),
                            row.getString("title"),
                            row.getString("body_markdown"),
                            row.getObject("lesson_id", Long.class),
                            row.getLong("revision"),
                            EditorialViews.Status.valueOf(row.getString("status")),
                            row.getObject("updated_at", OffsetDateTime.class));

    private final JdbcClient jdbc;

    EditorialRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    EditorialViews.Page<EditorialViews.Course> listCourses(Actor actor, int page, int size) {
        var items =
                jdbc.sql(
                                """
                SELECT course.id, course.slug, course.title FROM course
                """
                                        + ACCESS_COURSE
                                        + " ORDER BY course.slug OFFSET :offset LIMIT :size")
                        .param("admin", actor.admin())
                        .param("userId", actor.id())
                        .param("offset", (long) page * size)
                        .param("size", size)
                        .query(
                                (row, index) ->
                                        new EditorialViews.Course(
                                                row.getLong("id"),
                                                row.getString("slug"),
                                                row.getString("title"),
                                                true))
                        .list();
        long count =
                jdbc.sql("SELECT count(*) FROM course " + ACCESS_COURSE)
                        .param("admin", actor.admin())
                        .param("userId", actor.id())
                        .query(Long.class)
                        .single();
        return new EditorialViews.Page<>(items, page, size, count);
    }

    Optional<String> accessibleCourse(Actor actor, long courseId) {
        return jdbc.sql("SELECT course.slug FROM course " + ACCESS_COURSE + " AND course.id = :id")
                .param("admin", actor.admin())
                .param("userId", actor.id())
                .param("id", courseId)
                .query(String.class)
                .optional();
    }

    EditorialViews.Page<EditorialViews.Draft> listDrafts(
            Actor actor, long courseId, int page, int size) {
        var items =
                jdbc.sql(
                                FIND_DRAFT
                                        + DRAFT_OWNER
                                        + " ORDER BY draft.id DESC OFFSET :offset LIMIT :size")
                        .param("admin", actor.admin())
                        .param("userId", actor.id())
                        .param("course", courseId)
                        .param("offset", (long) page * size)
                        .param("size", size)
                        .query(DRAFT)
                        .list();
        long count =
                jdbc.sql("SELECT count(*) FROM lesson_draft draft " + DRAFT_OWNER)
                        .param("admin", actor.admin())
                        .param("userId", actor.id())
                        .param("course", courseId)
                        .query(Long.class)
                        .single();
        return new EditorialViews.Page<>(items, page, size, count);
    }

    Optional<EditorialViews.Draft> draft(long id, boolean lock) {
        return jdbc.sql(FIND_DRAFT + " WHERE draft.id = :id" + (lock ? " FOR UPDATE OF draft" : ""))
                .param("id", id)
                .query(DRAFT)
                .optional();
    }

    Optional<Long> insertDraft(
            long courseId, long authorId, Long lessonId, CourseAdminDtos.CreateLesson input) {
        return jdbc.sql(
                        """
                INSERT INTO lesson_draft (course_id, author_id, lesson_id, slug, title, body_markdown)
                VALUES (:courseId, :authorId, :lessonId, :slug, :title, :body)
                ON CONFLICT (course_id, slug) DO NOTHING RETURNING id
                """)
                .param("courseId", courseId)
                .param("authorId", authorId)
                .param("lessonId", lessonId, java.sql.Types.BIGINT)
                .param("slug", input.slug())
                .param("title", input.title().strip())
                .param("body", input.bodyMarkdown())
                .query(Long.class)
                .optional();
    }

    boolean reserved(long courseId, String slug) {
        return jdbc.sql(
                        "SELECT EXISTS (SELECT 1 FROM lesson_draft WHERE course_id = :course AND slug = :slug)")
                .param("course", courseId)
                .param("slug", slug)
                .query(Boolean.class)
                .single();
    }

    void revise(long id, String title, String body) {
        jdbc.sql(
                        """
                UPDATE lesson_draft SET title = :title, body_markdown = :body,
                    revision = revision + 1, status = 'DRAFT', updated_at = clock_timestamp()
                WHERE id = :id
                """)
                .param("id", id)
                .param("title", title.strip())
                .param("body", body)
                .update();
    }

    void setStatus(long id, EditorialViews.Status status) {
        jdbc.sql(
                        "UPDATE lesson_draft SET status = :status, updated_at = clock_timestamp() WHERE id = :id")
                .param("status", status.name())
                .param("id", id)
                .update();
    }

    void markPublished(long id, long lessonId) {
        jdbc.sql(
                        """
                UPDATE lesson_draft SET lesson_id = :lesson, status = 'PUBLISHED',
                    updated_at = clock_timestamp() WHERE id = :id
                """)
                .param("id", id)
                .param("lesson", lessonId)
                .update();
    }

    Optional<EditorialViews.Target> findTarget(long courseId, String slug) {
        return jdbc.sql(
                        """
                SELECT lesson.id, lesson.title, lesson.body_markdown, lesson.published_at,
                       lesson.updated_at, course.published_at IS NOT NULL
                           AND lesson.published_at IS NOT NULL AS visible
                FROM lesson JOIN course ON course.id = lesson.course_id
                WHERE lesson.course_id = :course AND lesson.slug = :slug
                """)
                .param("course", courseId)
                .param("slug", slug)
                .query(
                        (row, index) ->
                                new EditorialViews.Target(
                                        row.getLong("id"),
                                        row.getString("title"),
                                        row.getString("body_markdown"),
                                        row.getObject("published_at", OffsetDateTime.class),
                                        row.getObject("updated_at", OffsetDateTime.class),
                                        row.getBoolean("visible")))
                .optional();
    }

    long applyPublication(EditorialViews.Draft draft, EditorialViews.Snapshot snapshot) {
        String sql =
                draft.lessonId() == null
                        ? """
                INSERT INTO lesson (course_id, slug, title, body_markdown, position, published_at)
                SELECT :course, :slug, :title, :body, COALESCE(MAX(position), 0) + 1, CURRENT_TIMESTAMP
                FROM lesson WHERE course_id = :course
                RETURNING id
                """
                        : """
                UPDATE lesson SET title = :title, body_markdown = :body,
                    published_at = COALESCE(published_at, CURRENT_TIMESTAMP), updated_at = clock_timestamp()
                WHERE course_id = :course AND slug = :slug AND id = :lesson
                RETURNING id
                """;
        var statement =
                jdbc.sql(sql)
                        .param("course", draft.courseId())
                        .param("slug", draft.slug())
                        .param("title", snapshot.review().title())
                        .param("body", snapshot.bodyMarkdown());
        if (draft.lessonId() != null) {
            statement.param("lesson", draft.lessonId());
        }
        return statement.query(Long.class).single();
    }

    List<EditorialViews.Assignment> listAssignments(long courseId) {
        return jdbc.sql(
                        """
                SELECT account.id, account.email FROM course_author_assignment assignment
                JOIN account ON account.id = assignment.author_id
                WHERE assignment.course_id = :course AND account.role = 'AUTHOR'
                ORDER BY account.email
                """)
                .param("course", courseId)
                .query(
                        (row, index) ->
                                new EditorialViews.Assignment(
                                        row.getLong("id"), row.getString("email")))
                .list();
    }

    boolean assign(long courseId, long authorId, long adminId) {
        return jdbc.sql(
                        """
                WITH author AS (SELECT id FROM account WHERE id = :author AND role = 'AUTHOR'),
                inserted AS (
                    INSERT INTO course_author_assignment (course_id, author_id, assigned_by)
                    SELECT :course, id, :admin FROM author ON CONFLICT (course_id, author_id) DO NOTHING
                ) SELECT EXISTS (SELECT 1 FROM author)
                """)
                .param("author", authorId)
                .param("course", courseId)
                .param("admin", adminId)
                .query(Boolean.class)
                .single();
    }

    void unassign(long courseId, long authorId) {
        jdbc.sql(
                        "DELETE FROM course_author_assignment WHERE course_id = :course AND author_id = :author")
                .param("course", courseId)
                .param("author", authorId)
                .update();
    }
}
