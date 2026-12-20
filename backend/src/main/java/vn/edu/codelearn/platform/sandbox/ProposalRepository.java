package vn.edu.codelearn.platform.sandbox;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.json.JsonMapper;
import vn.edu.codelearn.platform.sandbox.ProposalViews.Document;
import vn.edu.codelearn.platform.sandbox.ProposalViews.Event;
import vn.edu.codelearn.platform.sandbox.ProposalViews.Page;
import vn.edu.codelearn.platform.sandbox.ProposalViews.State;
import vn.edu.codelearn.platform.sandbox.ProposalViews.Stored;
import vn.edu.codelearn.platform.sandbox.ProposalViews.Summary;
import vn.edu.codelearn.platform.sandbox.ProposalViews.Target;

@Repository
class ProposalRepository {
    private static final String SUMMARY =
            """
       SELECT p.id, p.revision, p.author_id, p.kind, p.state, p.lesson_id, c.title AS course_title,
              l.title AS lesson_title, COALESCE(p.document->'exercise'->>'title', 'Quiz · ' || l.title) AS title
       """;
    private static final String SOURCE =
            """
        FROM author_proposal p JOIN lesson l ON l.id=p.lesson_id JOIN course c ON c.id=l.course_id
        WHERE (CASE WHEN :admin THEN p.state IN ('IN_REVIEW','APPROVED','PUBLISHED','CHANGES_REQUESTED')
               ELSE p.author_id=:actor AND EXISTS (
                  SELECT 1 FROM course_author_assignment a WHERE a.course_id=c.id AND a.author_id=:actor
               ) END)
        """;
    private final JdbcClient jdbc;
    private final JsonMapper json;

    ProposalRepository(JdbcClient jdbc, JsonMapper json) {
        this.jdbc = jdbc;
        this.json = json;
    }

    List<Target> targets(long author) {
        return jdbc.sql(
                        """
            SELECT l.id AS lesson_id,c.title AS course_title,l.title AS lesson_title
            FROM published_lesson l JOIN course c ON c.id=l.course_id
            JOIN course_author_assignment a ON a.course_id=c.id
            WHERE a.author_id=:author ORDER BY c.title,c.id,l.position
            """)
                .param("author", author)
                .query((r, i) -> target(r))
                .list();
    }

    long recentChecks(long author) {
        return jdbc.sql(
                        """
            SELECT count(*) FROM proposal_event
            WHERE actor_id=:actor AND state='CHECKING' AND created_at > clock_timestamp() - interval '1 minute'
            """)
                .param("actor", author)
                .query(Long.class)
                .single();
    }

    boolean lockAssigned(long author, long lesson) {
        return jdbc.sql(
                        """
            SELECT l.id FROM lesson l JOIN course c ON c.id=l.course_id
            JOIN course_author_assignment a ON a.course_id=c.id
            JOIN account u ON u.id=a.author_id
            WHERE l.id=:lesson AND a.author_id=:author AND u.role='AUTHOR'
              AND c.published_at IS NOT NULL AND l.published_at IS NOT NULL
            FOR UPDATE OF l FOR SHARE OF a,c,u
            """)
                .param("lesson", lesson)
                .param("author", author)
                .query(Long.class)
                .optional()
                .isPresent();
    }

    Page list(long actor, boolean admin, int page, int size) {
        long count =
                jdbc.sql("SELECT count(*) " + SOURCE)
                        .param("admin", admin)
                        .param("actor", actor)
                        .query(Long.class)
                        .single();
        int actual = (int) Math.min(page, Math.max(0, count - 1) / size);
        var items =
                jdbc.sql(
                                SUMMARY
                                        + SOURCE
                                        + """
            ORDER BY CASE WHEN p.state IN ('IN_REVIEW','APPROVED') THEN 0 ELSE 1 END,p.updated_at DESC,p.id DESC
            LIMIT :size OFFSET :offset
            """)
                        .param("admin", admin)
                        .param("actor", actor)
                        .param("size", size)
                        .param("offset", (long) actual * size)
                        .query((r, i) -> summary(r))
                        .list();
        return new Page(items, actual, size, count);
    }

    Optional<Stored> find(long actor, boolean admin, long id, boolean lock) {
        return jdbc.sql(
                        SUMMARY
                                + ", p.document,p.base_quiz_id,p.check_index,p.check_error,p.exercise_id,p.quiz_id "
                                + SOURCE
                                + " AND p.id=:id"
                                + (lock ? " FOR UPDATE OF p" : ""))
                .param("admin", admin)
                .param("actor", actor)
                .param("id", id)
                .query(
                        (r, i) ->
                                new Stored(
                                        summary(r),
                                        json.readValue(r.getString("document"), Document.class),
                                        r.getObject("base_quiz_id", Long.class),
                                        r.getInt("check_index"),
                                        r.getString("check_error"),
                                        r.getObject("exercise_id", Long.class),
                                        r.getObject("quiz_id", Long.class)))
                .optional();
    }

    List<Event> events(long id) {
        return jdbc.sql(
                        """
            SELECT revision,state,comment,created_at FROM proposal_event
            WHERE proposal_id=:id ORDER BY revision DESC LIMIT 50
            """)
                .param("id", id)
                .query(
                        (r, i) ->
                                new Event(
                                        r.getLong("revision"),
                                        State.valueOf(r.getString("state")),
                                        r.getString("comment"),
                                        r.getObject("created_at", java.time.OffsetDateTime.class)))
                .list();
    }

    long insert(long actor, long lesson, Document doc, Long base) {
        return jdbc.sql(
                        """
            INSERT INTO author_proposal(author_id,lesson_id,kind,document,base_quiz_id)
            VALUES (:actor,:lesson,:kind,CAST(:doc AS jsonb),:base) RETURNING id
            """)
                .param("actor", actor)
                .param("lesson", lesson)
                .param("kind", doc.kind())
                .param("doc", json.writeValueAsString(doc))
                .param("base", base)
                .query(Long.class)
                .single();
    }

    void save(long id, Document doc) {
        jdbc.sql(
                        """
            UPDATE author_proposal SET document=CAST(:doc AS jsonb),revision=revision+1,state='DRAFT',
              check_index=0,check_error=NULL,updated_at=DEFAULT WHERE id=:id
            """)
                .param("id", id)
                .param("doc", json.writeValueAsString(doc))
                .update();
    }

    void transition(
            long id, long actor, State state, String comment, Long exerciseId, Long quizId) {
        jdbc.sql(
                        """
            WITH moved AS (
                UPDATE author_proposal SET revision=revision+1,state=:state,updated_at=DEFAULT,
                 check_index=CASE WHEN :state='CHECKING' THEN 0 ELSE check_index END,
                 check_error=NULL,lease_token=NULL,lease_until=NULL,exercise_id=:exercise,quiz_id=:quiz
                WHERE id=:id RETURNING id,revision,state,document
            )
            INSERT INTO proposal_event(proposal_id,revision,state,actor_id,comment,snapshot)
            SELECT id,revision,state,:actor,:comment,CASE WHEN state='IN_REVIEW' THEN document END FROM moved
            """)
                .param("id", id)
                .param("state", state.name())
                .param("actor", actor)
                .param("comment", comment)
                .param("exercise", exerciseId)
                .param("quiz", quizId)
                .update();
    }

    private static Target target(ResultSet r) throws SQLException {
        return new Target(
                r.getLong("lesson_id"), r.getString("course_title"), r.getString("lesson_title"));
    }

    private static Summary summary(ResultSet r) throws SQLException {
        return new Summary(
                r.getLong("id"),
                r.getLong("revision"),
                r.getLong("author_id"),
                target(r),
                r.getString("kind"),
                r.getString("title"),
                State.valueOf(r.getString("state")));
    }
}
