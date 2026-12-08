package vn.edu.codelearn.platform.content;

import java.sql.Types;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class ReviewRepository {

    private static final String JOIN =
            """
            FROM lesson_review review
            JOIN lesson_draft draft ON draft.id = review.draft_id
            JOIN course ON course.id = draft.course_id
            JOIN account author ON author.id = draft.author_id
            """;
    private static final String SNAPSHOT =
            """
            SELECT review.*, draft.course_id, draft.author_id, author.email AS author_email,
                draft.slug AS lesson_slug, course.slug AS course_slug
            """
                    + JOIN;
    private static final String FILTER =
            """
            WHERE review.status = :status AND (CAST(:course AS bigint) IS NULL OR draft.course_id = :course)
                AND (CAST(:author AS bigint) IS NULL OR draft.author_id = :author)
            """;
    private static final RowMapper<EditorialViews.Review> REVIEW =
            (row, index) ->
                    new EditorialViews.Review(
                            row.getLong("id"),
                            row.getLong("draft_id"),
                            row.getLong("course_id"),
                            row.getString("course_slug"),
                            row.getLong("author_id"),
                            row.getString("author_email"),
                            row.getString("lesson_slug"),
                            row.getLong("revision"),
                            row.getString("title"),
                            EditorialViews.Status.valueOf(row.getString("status")),
                            row.getObject("submitted_at", OffsetDateTime.class),
                            row.getObject("decided_by", Long.class),
                            row.getObject("decided_at", OffsetDateTime.class),
                            row.getString("comment"),
                            row.getObject("published_by", Long.class),
                            row.getObject("published_at", OffsetDateTime.class),
                            row.getObject("restored_from_review_id", Long.class));

    private final JdbcClient jdbc;

    ReviewRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    Optional<EditorialViews.Snapshot> find(long id) {
        return jdbc.sql(SNAPSHOT + " WHERE review.id = :id")
                .param("id", id)
                .query(
                        (row, index) ->
                                new EditorialViews.Snapshot(
                                        REVIEW.mapRow(row, index),
                                        row.getString("body_markdown"),
                                        row.getObject("target_updated_at", OffsetDateTime.class)))
                .optional();
    }

    EditorialViews.Page<EditorialViews.Review> history(long draftId, int page, int size) {
        var rows =
                jdbc.sql(
                                SNAPSHOT
                                        + " WHERE review.draft_id = :id ORDER BY revision DESC OFFSET :offset LIMIT :size")
                        .param("id", draftId)
                        .param("offset", (long) page * size)
                        .param("size", size)
                        .query(REVIEW)
                        .list();
        long count =
                jdbc.sql("SELECT count(*) FROM lesson_review WHERE draft_id = :id")
                        .param("id", draftId)
                        .query(Long.class)
                        .single();
        return new EditorialViews.Page<>(rows, page, size, count);
    }

    EditorialViews.Page<EditorialViews.Review> queue(
            EditorialViews.Status status, Long courseId, Long authorId, int page, int size) {
        var rows =
                filtered(
                                SNAPSHOT
                                        + FILTER
                                        + " ORDER BY review.submitted_at DESC, review.id DESC OFFSET :offset LIMIT :size",
                                status,
                                courseId,
                                authorId)
                        .param("offset", (long) page * size)
                        .param("size", size)
                        .query(REVIEW)
                        .list();
        long count =
                filtered("SELECT count(*) " + JOIN + FILTER, status, courseId, authorId)
                        .query(Long.class)
                        .single();
        return new EditorialViews.Page<>(rows, page, size, count);
    }

    private JdbcClient.StatementSpec filtered(
            String sql, EditorialViews.Status status, Long courseId, Long authorId) {
        return jdbc.sql(sql)
                .param("status", status.name())
                .param("course", courseId, Types.BIGINT)
                .param("author", authorId, Types.BIGINT);
    }

    long snapshot(
            EditorialViews.Draft draft, long actor, OffsetDateTime targetUpdatedAt, Long sourceId) {
        return jdbc.sql(
                        """
                INSERT INTO lesson_review (draft_id, revision, title, body_markdown, target_updated_at,
                    submitted_by, restored_from_review_id)
                VALUES (:draft, :revision, :title, :body, :targetUpdatedAt, :actor, :sourceId)
                RETURNING id
                """)
                .param("draft", draft.id())
                .param("revision", draft.revision())
                .param("title", draft.title())
                .param("body", draft.bodyMarkdown())
                .param("targetUpdatedAt", targetUpdatedAt, Types.TIMESTAMP_WITH_TIMEZONE)
                .param("actor", actor)
                .param("sourceId", sourceId, Types.BIGINT)
                .query(Long.class)
                .single();
    }

    void decide(long reviewId, EditorialViews.Status status, long adminId, String comment) {
        jdbc.sql(
                        """
                WITH decision AS (
                    UPDATE lesson_review SET status = :status, decided_by = :admin,
                        decided_at = clock_timestamp(), comment = :comment WHERE id = :review
                    RETURNING id, status, decided_by, comment, decided_at
                )
                INSERT INTO lesson_review_decision (review_id, status, actor_id, comment, decided_at)
                SELECT id, status, decided_by, comment, decided_at FROM decision
                """)
                .param("status", status.name())
                .param("admin", adminId)
                .param("comment", comment, Types.VARCHAR)
                .param("review", reviewId)
                .update();
    }

    List<EditorialViews.DecisionEvent> decisions(long id) {
        return jdbc.sql(
                        """
                SELECT status, actor_id, comment, decided_at FROM lesson_review_decision
                WHERE review_id = :id ORDER BY id
                """)
                .param("id", id)
                .query(
                        (row, index) ->
                                new EditorialViews.DecisionEvent(
                                        EditorialViews.Status.valueOf(row.getString("status")),
                                                row.getLong("actor_id"),
                                        row.getString("comment"),
                                                row.getObject("decided_at", OffsetDateTime.class)))
                .list();
    }

    void publish(long reviewId, long adminId) {
        jdbc.sql(
                        """
                UPDATE lesson_review SET status = 'PUBLISHED', published_by = :admin,
                    published_at = clock_timestamp() WHERE id = :review
                """)
                .param("admin", adminId)
                .param("review", reviewId)
                .update();
    }
}
