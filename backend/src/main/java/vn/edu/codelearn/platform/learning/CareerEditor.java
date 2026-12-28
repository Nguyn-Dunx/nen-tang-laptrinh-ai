package vn.edu.codelearn.platform.learning;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Types;
import java.time.OffsetDateTime;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;
import vn.edu.codelearn.platform.common.ApiException;
import vn.edu.codelearn.platform.identity.CurrentUser;

@Service
class CareerEditor {
    private final JdbcClient jdbc;
    private final CurrentUser current;
    private final JsonMapper json = LearningPathRepository.JSON;

    CareerEditor(JdbcClient jdbc, CurrentUser current) {
        this.jdbc = jdbc;
        this.current = current;
    }

    record Draft(
            String slug, int revision, Integer live, boolean archived, CareerDocument document) {}

    record Version(int revision, String action, Long actor, OffsetDateTime createdAt) {}

    record Resource(
            long id, String title, String course, boolean quiz, Long exerciseId, String exercise) {}

    record Save(@Min(0) int revision, @NotNull @Valid CareerDocument document) {}

    enum Action {
        PUBLISH,
        ARCHIVE,
        UNARCHIVE,
        RESTORE
    }

    record Command(@Positive int revision, @NotNull Action action, @Positive Integer source) {}

    private long admin() {
        var actor = current.actor();
        if (!actor.admin()) throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN");
        return actor.id();
    }

    List<Draft> list() {
        admin();
        return jdbc.sql("SELECT * FROM career_track ORDER BY (draft->>'position')::int,slug")
                .query(this::map)
                .list();
    }

    List<Resource> resources() {
        admin();
        return jdbc.sql(
                        """
   SELECT l.id,l.title,c.title AS course,EXISTS(SELECT FROM lesson_quiz q WHERE q.lesson_id=l.id) AS quiz,
      e.id AS exercise_id,e.title AS exercise FROM published_lesson l
   JOIN course c ON c.id=l.course_id LEFT JOIN exercise e ON e.lesson_id=l.id ORDER BY c.title,l.position,e.id
   """)
                .query(Resource.class)
                .list();
    }

    List<Version> history(String slug) {
        admin();
        return jdbc.sql(
                        "SELECT revision,action,actor,created_at FROM career_version WHERE slug=? ORDER BY revision DESC")
                .param(slug)
                .query(Version.class)
                .list();
    }

    private Draft map(ResultSet r, int i) throws SQLException {
        return new Draft(
                r.getString("slug"),
                r.getInt("revision"),
                r.getObject("live", Integer.class),
                r.getBoolean("archived"),
                json.readValue(r.getString("draft"), CareerDocument.class));
    }

    Draft lock(String slug, int revision) {
        var row =
                jdbc.sql("SELECT * FROM career_track WHERE slug=? FOR UPDATE")
                        .param(slug)
                        .query(this::map)
                        .optional()
                        .orElseThrow(CareerEditor::missing);
        if (row.revision() != revision) throw conflict();
        return row;
    }

    static ApiException missing() {
        return new ApiException(HttpStatus.NOT_FOUND, "CAREER_NOT_FOUND");
    }

    static ApiException conflict() {
        return new ApiException(HttpStatus.CONFLICT, "CAREER_REVISION_CONFLICT");
    }

    @Transactional
    Draft save(String slug, Save request) {
        long actor = admin();
        request.document().validateStructure();
        if (request.revision() == 0) {
            int revision =
                    jdbc.sql(
                                    """
                INSERT INTO career_track(slug,revision,draft)
                SELECT ?, coalesce(max(revision),0)+1, ?::jsonb FROM career_deletion WHERE slug=?
                ON CONFLICT DO NOTHING RETURNING revision
                """)
                            .params(slug, json.writeValueAsString(request.document()), slug)
                            .query(Integer.class)
                            .optional()
                            .orElseThrow(CareerEditor::conflict);
            var created = new Draft(slug, revision, null, false, request.document());
            record(created, "CREATE", actor);
            return created;
        }
        var row = lock(slug, request.revision());
        return update(row, request.document(), "SAVE", actor);
    }

    @Transactional
    Draft change(String slug, Command request) {
        long actor = admin();
        var row = lock(slug, request.revision());
        if (request.action() == Action.UNARCHIVE && !row.archived()) throw conflict();
        var doc = row.document();
        if (request.action() == Action.RESTORE) {
            if (request.source() == null) throw CareerDocument.invalid();
            String saved =
                    jdbc.sql("SELECT document FROM career_version WHERE slug=? AND revision=?")
                            .params(slug, request.source())
                            .query(String.class)
                            .optional()
                            .orElseThrow(CareerEditor::missing);
            doc = json.readValue(saved, CareerDocument.class);
        }
        if (request.action() == Action.PUBLISH) {
            doc.validatePublication();
            publish(slug, doc);
        }
        return update(row, doc, request.action().name(), actor);
    }

    @Transactional
    void importDraft(String slug, int revision, CareerDocument doc) {
        if (revision == 0) {
            save(slug, new Save(0, doc));
            return;
        }
        var actor = admin();
        var row = lock(slug, revision);
        update(row, doc, row.archived() ? "IMPORT_REOPEN" : "IMPORT_DRAFT", actor);
    }

    private Draft update(Draft row, CareerDocument doc, String action, long actor) {
        boolean publish = action.equals("PUBLISH");
        Integer live = publish ? Integer.valueOf(row.revision() + 1) : row.live();
        // An archived release must stay private until an explicit publish.
        boolean reopen = action.equals("UNARCHIVE") || action.equals("IMPORT_REOPEN");
        if (reopen) live = null;
        boolean archived = action.equals("ARCHIVE") || (!publish && !reopen && row.archived());
        var next = new Draft(row.slug(), row.revision() + 1, live, archived, doc);
        record(next, action, actor);
        jdbc.sql(
                        "UPDATE career_track SET revision=:rev,live=:live,archived=:archived,draft=CAST(:draft AS jsonb) WHERE slug=:slug")
                .param("slug", next.slug())
                .param("rev", next.revision())
                .param("live", live, Types.INTEGER)
                .param("archived", archived)
                .param("draft", json.writeValueAsString(doc))
                .update();
        return next;
    }

    private void record(Draft row, String action, long actor) {
        jdbc.sql(
                        "INSERT INTO career_version(slug,revision,action,actor,document) VALUES (?,?,?,?,?::jsonb)")
                .params(
                        row.slug(),
                        row.revision(),
                        action,
                        actor,
                        json.writeValueAsString(row.document()))
                .update();
    }

    private void publish(String slug, CareerDocument doc) {
        int position = 0;
        for (var s : doc.stages()) {
            checkExercise(s.labId());
            long id =
                    jdbc.sql(
                                    """
      INSERT INTO career_stage(track,name,level,title,goal,project,first_check,second_check,lab_id,label,experience,sort_order)
      VALUES (:track,:name,:level,:title,:goal,:project,:first,:second,:lab,:label,:years,:pos)
      ON CONFLICT(track,level) DO UPDATE SET name=excluded.name,title=excluded.title,goal=excluded.goal,
       project=excluded.project,first_check=excluded.first_check,second_check=excluded.second_check,
       lab_id=excluded.lab_id,label=excluded.label,experience=excluded.experience,sort_order=excluded.sort_order
      RETURNING id
     """)
                            .param("track", slug)
                            .param("name", doc.name())
                            .param("level", s.level())
                            .param("title", s.title())
                            .param("goal", s.goal())
                            .param("project", s.project())
                            .param("first", s.checks().getFirst())
                            .param("second", s.checks().getLast())
                            .param("lab", s.labId(), Types.BIGINT)
                            .param("label", s.label())
                            .param("years", s.experience())
                            .param("pos", ++position)
                            .query(Long.class)
                            .single();
            jdbc.sql("DELETE FROM career_skill WHERE stage_id=?").param(id).update();
            int order = 0;
            for (var k : s.skills()) link(id, ++order, k);
        }
    }

    private void checkExercise(Long id) {
        if (id != null
                && jdbc.sql(
                                """
    SELECT e.id FROM exercise e JOIN published_lesson l ON e.lesson_id=l.id WHERE e.id=? FOR SHARE
    """)
                        .param(id)
                        .query(Long.class)
                        .optional()
                        .isEmpty()) throw unavailable();
    }

    private ApiException unavailable() {
        return new ApiException(HttpStatus.BAD_REQUEST, "CAREER_RESOURCE_UNAVAILABLE");
    }

    private void link(long id, int order, CareerDocument.Skill skill) {
        checkExercise(skill.exerciseId());
        if (jdbc.sql(
                        """
     SELECT l.id FROM published_lesson l WHERE l.id=? AND
       (NOT ? OR EXISTS(SELECT FROM lesson_quiz q WHERE q.lesson_id=l.id)) FOR SHARE
     """)
                .params(skill.lessonId(), skill.needsQuiz())
                .query(Long.class)
                .optional()
                .isEmpty()) throw unavailable();
        jdbc.sql(
                        """
    INSERT INTO career_skill(stage_id,position,lesson_id,title,description,mandatory,needs_quiz,exercise_id)
    VALUES (:stage,:pos,:lesson,:title,:description,:mandatory,:quiz,:exercise)
    """)
                .param("stage", id)
                .param("pos", order)
                .param("lesson", skill.lessonId())
                .param("title", skill.title())
                .param("description", skill.description())
                .param("mandatory", skill.mandatory())
                .param("quiz", skill.needsQuiz())
                .param("exercise", skill.exerciseId(), Types.BIGINT)
                .update();
    }
}
