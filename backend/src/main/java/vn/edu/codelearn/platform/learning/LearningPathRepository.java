package vn.edu.codelearn.platform.learning;

import java.sql.Types;
import java.time.OffsetDateTime;
import java.util.Optional;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.json.JsonMapper;
import vn.edu.codelearn.platform.learning.LearningPathViews.Document;
import vn.edu.codelearn.platform.learning.LearningPathViews.DraftItem;
import vn.edu.codelearn.platform.learning.LearningPathViews.DraftRow;
import vn.edu.codelearn.platform.learning.LearningPathViews.Item;
import vn.edu.codelearn.platform.learning.LearningPathViews.Page;
import vn.edu.codelearn.platform.learning.LearningPathViews.PlacementAttempt;
import vn.edu.codelearn.platform.learning.LearningPathViews.Release;

@Repository
class LearningPathRepository {

    static final JsonMapper JSON = JsonMapper.builder().build();

    private static final String RELEASE =
            """
            SELECT path.id, path.slug, release.revision, release.document, release.published_at
            FROM learning_path path JOIN learning_path_release release
                ON release.path_id = path.id AND release.revision = path.published_revision
            """;
    private static final String OWN_ATTEMPTS =
            " FROM learning_path_placement_attempt WHERE path_id = :path AND user_id = :user";
    private static final RowMapper<Release> RELEASE_ROW =
            (row, index) ->
                    new Release(
                            row.getLong("id"),
                            row.getString("slug"),
                            row.getLong("revision"),
                            JSON.readValue(row.getString("document"), Document.class),
                            row.getObject("published_at", OffsetDateTime.class));
    private static final RowMapper<PlacementAttempt> ATTEMPT =
            (row, index) ->
                    new PlacementAttempt(
                            row.getLong("id"),
                            row.getLong("revision"),
                            row.getInt("percent"),
                            LearningPathViews.Level.valueOf(row.getString("recommended_level")),
                            row.getString("start_node_id"),
                            row.getObject("submitted_at", OffsetDateTime.class));
    private final JdbcClient jdbc;

    LearningPathRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    Optional<Long> insert(String slug, Document document) {
        return jdbc.sql(
                        """
                INSERT INTO learning_path (slug, draft_document) VALUES (:slug, CAST(:doc AS jsonb))
                ON CONFLICT (slug) DO NOTHING RETURNING id
                """)
                .param("slug", slug)
                .param("doc", JSON.writeValueAsString(document))
                .query(Long.class)
                .optional();
    }

    Optional<DraftRow> findDraft(long id, boolean lock) {
        return jdbc.sql(
                        """
                SELECT id, slug, revision, published_revision, draft_document FROM learning_path WHERE id = :id
                """
                                + (lock ? " FOR UPDATE" : ""))
                .param("id", id)
                .query(
                        (row, index) ->
                                new DraftRow(
                                        row.getLong("id"),
                                        row.getString("slug"),
                                        row.getLong("revision"),
                                        row.getObject("published_revision", Long.class),
                                        JSON.readValue(
                                                row.getString("draft_document"), Document.class)))
                .optional();
    }

    Page<DraftItem> listDrafts(int page, int size) {
        var items =
                jdbc.sql(
                                """
                SELECT id, slug, revision, published_revision, draft_document->>'title' AS title
                FROM learning_path ORDER BY slug OFFSET :offset LIMIT :size
                """)
                        .param("offset", (long) page * size)
                        .param("size", size)
                        .query(
                                (row, index) ->
                                        new DraftItem(
                                                row.getLong("id"),
                                                row.getString("slug"),
                                                row.getString("title"),
                                                row.getLong("revision"),
                                                row.getObject("published_revision", Long.class)))
                        .list();
        long count = jdbc.sql("SELECT count(*) FROM learning_path").query(Long.class).single();
        return new Page<>(items, page, size, count);
    }

    void save(long id, Document document) {
        jdbc.sql(
                        """
                UPDATE learning_path SET draft_document = CAST(:doc AS jsonb),
                    revision = revision + 1, updated_at = clock_timestamp() WHERE id = :id
                """)
                .param("id", id)
                .param("doc", JSON.writeValueAsString(document))
                .update();
    }

    void release(DraftRow draft, long adminId) {
        jdbc.sql(
                        """
                INSERT INTO learning_path_release (path_id, revision, document, published_by)
                SELECT id, revision, draft_document, :admin FROM learning_path WHERE id = :id
                """)
                .param("admin", adminId)
                .param("id", draft.id())
                .update();
        jdbc.sql("UPDATE learning_path SET published_revision = revision WHERE id = :id")
                .param("id", draft.id())
                .update();
    }

    Optional<Release> publishedBySlug(String slug) {
        return jdbc.sql(RELEASE + " WHERE path.slug = :slug")
                .param("slug", slug)
                .query(RELEASE_ROW)
                .optional();
    }

    Optional<Release> publishedById(long id) {
        return jdbc.sql(RELEASE + " WHERE path.id = :id")
                .param("id", id)
                .query(RELEASE_ROW)
                .optional();
    }

    void mark(long user, long path, String node, LearningPathViews.ChoiceStatus status) {
        if (status == LearningPathViews.ChoiceStatus.AUTO) {
            jdbc.sql("DELETE FROM learning_path_choice WHERE user_id=? AND path_id=? AND node_id=?")
                    .params(user, path, node)
                    .update();
            return;
        }
        jdbc.sql(
                        """
        INSERT INTO learning_path_choice(user_id,path_id,node_id,status) VALUES(?,?,?,?)
        ON CONFLICT(user_id,path_id,node_id) DO UPDATE SET status=excluded.status,updated_at=clock_timestamp()
        """)
                .params(user, path, node, status.name())
                .update();
    }

    java.util.Map<String, LearningPathViews.ProgressStatus> choices(long user, long path) {
        var status = new java.util.HashMap<String, LearningPathViews.ProgressStatus>();
        jdbc.sql("SELECT node_id,status FROM learning_path_choice WHERE user_id=? AND path_id=?")
                .params(user, path)
                .query(
                        (rs, i) ->
                                status.put(
                                        rs.getString(1),
                                        LearningPathViews.ProgressStatus.valueOf(rs.getString(2))))
                .list();
        return status;
    }

    java.util.List<LearningPathViews.Resume> resume(long user) {
        return jdbc.sql(
                        """
        SELECT p.slug,c.node_id,n->>'title' AS title
        FROM learning_path_choice c JOIN learning_path p ON c.path_id=p.id
        JOIN learning_path_release r ON r.path_id=p.id AND r.revision=p.published_revision
        CROSS JOIN LATERAL jsonb_array_elements(r.document->'nodes') n
        WHERE c.user_id=? AND c.status='IN_PROGRESS' AND n->>'id'=c.node_id
        ORDER BY c.updated_at DESC LIMIT 1
        """)
                .param(user)
                .query(LearningPathViews.Resume.class)
                .list();
    }

    void lockPlacementVersion(long id) {
        jdbc.sql("SELECT id FROM learning_path WHERE id = :id FOR SHARE")
                .param("id", id)
                .query(Long.class)
                .optional();
    }

    Page<Item> listPublic(int page, int size) {
        var items =
                jdbc.sql(
                                """
                SELECT path.id, path.slug, release.revision, release.published_at,
                       release.document->>'title' AS title, release.document->>'description' AS description
                FROM learning_path path JOIN learning_path_release release
                    ON release.path_id = path.id AND release.revision = path.published_revision
                ORDER BY path.slug OFFSET :offset LIMIT :size
                """)
                        .param("offset", (long) page * size)
                        .param("size", size)
                        .query(
                                (row, index) ->
                                        new Item(
                                                row.getLong("id"),
                                                row.getString("slug"),
                                                row.getString("title"),
                                                row.getString("description"),
                                                row.getLong("revision"),
                                                row.getObject(
                                                        "published_at", OffsetDateTime.class)))
                        .list();
        long count =
                jdbc.sql("SELECT count(*) FROM learning_path WHERE published_revision IS NOT NULL")
                        .query(Long.class)
                        .single();
        return new Page<>(items, page, size, count);
    }

    PlacementAttempt insertAttempt(
            long path,
            long version,
            long userId,
            int percent,
            LearningPathViews.Level level,
            String start) {
        return jdbc.sql(
                        """
                INSERT INTO learning_path_placement_attempt (path_id, revision, user_id, percent,
                    recommended_level, start_node_id)
                VALUES (:path, :version, :user, :percent, :level, :start)
                RETURNING id, revision, percent, recommended_level, start_node_id, submitted_at
                """)
                .param("path", path)
                .param("version", version)
                .param("user", userId)
                .param("percent", percent)
                .param("level", level.name())
                .param("start", start, Types.VARCHAR)
                .query(ATTEMPT)
                .single();
    }

    Optional<PlacementAttempt> attempt(long path, long userId, long attemptId) {
        return jdbc.sql("SELECT * " + OWN_ATTEMPTS + " AND id = :attempt")
                .param("path", path)
                .param("user", userId)
                .param("attempt", attemptId)
                .query(ATTEMPT)
                .optional();
    }

    Page<PlacementAttempt> attempts(long path, long userId, int page, int size) {
        var items =
                jdbc.sql(
                                "SELECT * "
                                        + OWN_ATTEMPTS
                                        + " ORDER BY id DESC OFFSET :offset LIMIT :size")
                        .param("path", path)
                        .param("user", userId)
                        .param("offset", (long) page * size)
                        .param("size", size)
                        .query(ATTEMPT)
                        .list();
        long count =
                jdbc.sql("SELECT count(*) " + OWN_ATTEMPTS)
                        .param("path", path)
                        .param("user", userId)
                        .query(Long.class)
                        .single();
        return new Page<>(items, page, size, count);
    }
}
