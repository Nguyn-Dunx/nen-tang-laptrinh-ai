package vn.edu.codelearn.platform.learning;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Types;
import java.util.ArrayList;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.codelearn.platform.common.ApiException;

@Repository
class CareerRepository {
    private final JdbcClient jdbc;

    CareerRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    record Skill(
            String title,
            String description,
            String courseSlug,
            String lessonSlug,
            boolean started,
            boolean completed,
            boolean quizAvailable,
            boolean quizPassed,
            boolean mandatory,
            boolean needsQuiz,
            Long exerciseId,
            boolean exerciseAccepted) {}

    record Stage(
            long id,
            String track,
            String name,
            String level,
            String label,
            String experience,
            String summary,
            String cover,
            boolean selected,
            Integer score,
            Integer total,
            String recommended,
            String title,
            String goal,
            String project,
            List<String> checks,
            List<Boolean> checked,
            Long exerciseId,
            String exerciseTitle,
            boolean accepted,
            List<Skill> skills) {}

    private static final String QUERY =
            """
      SELECT s.*, l.course_slug, l.slug AS lesson_slug, coalesce(k.title,l.title) AS skill_title,
        v.document->>'cover' AS cover,v.document->>'summary' AS summary, g.user_id IS NOT NULL AS selected,
        a.score,a.total,a.level AS recommended,k.mandatory,k.needs_quiz,
        x.id AS skill_exercise,EXISTS(SELECT FROM submission h WHERE h.exercise_id=x.id AND h.user_id=:uid
          AND h.verdict='ACCEPTED') AS skill_accepted, k.description,
        (p.lesson_id IS NOT NULL OR r.user_id IS NOT NULL) AS started,
        p.completed_at IS NOT NULL AS completed, q.id IS NOT NULL AS quiz_available,
        coalesce(r.best_count=q.total,false) AS quiz_passed,
        e.id AS exercise_id, e.title AS exercise_title,
        EXISTS(SELECT FROM submission sub WHERE sub.exercise_id=e.id AND sub.user_id=:uid
          AND sub.status='DONE' AND sub.verdict='ACCEPTED') AS accepted,
        EXISTS(SELECT FROM career_check cc WHERE cc.stage_id=s.id AND cc.user_id=:uid AND item=0) AS first_done,
        EXISTS(SELECT FROM career_check cc WHERE cc.stage_id=s.id AND cc.user_id=:uid AND item=1) AS second_done
      FROM career_stage s JOIN career_skill k ON k.stage_id=s.id
      JOIN published_lesson l ON l.id=k.lesson_id
      JOIN career_track t ON t.slug=s.track AND NOT t.archived
      JOIN career_version v ON v.slug=t.slug AND v.revision=t.live
      LEFT JOIN career_goal g ON g.slug=t.slug AND g.level=s.level AND g.user_id=:uid
      LEFT JOIN LATERAL (SELECT score,total,level FROM career_attempt ca
        WHERE ca.slug=t.slug AND ca.revision=t.live AND ca.user_id=:uid ORDER BY id DESC LIMIT 1) a ON true
      LEFT JOIN exercise x ON x.id=k.exercise_id AND EXISTS(SELECT FROM published_lesson px WHERE px.id=x.lesson_id)
      LEFT JOIN lesson_progress p ON p.user_id=:uid AND p.lesson_id=l.id
      LEFT JOIN LATERAL (SELECT id,jsonb_array_length(questions) AS total FROM lesson_quiz
        WHERE lesson_id=l.id ORDER BY id DESC LIMIT 1) q ON true
      LEFT JOIN lesson_quiz_result r ON r.user_id=:uid AND r.quiz_id=q.id
      LEFT JOIN exercise e ON e.id=s.lab_id AND EXISTS(SELECT FROM published_lesson pl WHERE pl.id=e.lesson_id)
      WHERE k.exercise_id IS NULL OR x.id IS NOT NULL
      ORDER BY (v.document->>'position')::int,s.track,s.sort_order,s.id,k.position
      """;

    List<Stage> read(Long userId) {
        return jdbc.sql(QUERY)
                .param("uid", userId, Types.BIGINT)
                .query(
                        rs -> {
                            List<Stage> stages = new ArrayList<>();
                            while (rs.next()) {
                                if (stages.isEmpty() || stages.getLast().id() != rs.getLong("id")) {
                                    stages.add(stage(rs));
                                }
                                stages.getLast()
                                        .skills()
                                        .add(
                                                new Skill(
                                                        rs.getString("skill_title"),
                                                        rs.getString("description"),
                                                        rs.getString("course_slug"),
                                                        rs.getString("lesson_slug"),
                                                        rs.getBoolean("started"),
                                                        rs.getBoolean("completed"),
                                                        rs.getBoolean("quiz_available"),
                                                        rs.getBoolean("quiz_passed"),
                                                        rs.getBoolean("mandatory"),
                                                        rs.getBoolean("needs_quiz"),
                                                        rs.getObject("skill_exercise", Long.class),
                                                        rs.getBoolean("skill_accepted")));
                            }
                            return stages;
                        });
    }

    private static Stage stage(ResultSet rs) throws SQLException {
        return new Stage(
                rs.getLong("id"),
                rs.getString("track"),
                rs.getString("name"),
                rs.getString("level"),
                rs.getString("label"),
                rs.getString("experience"),
                rs.getString("summary"),
                rs.getString("cover"),
                rs.getBoolean("selected"),
                rs.getObject("score", Integer.class),
                rs.getObject("total", Integer.class),
                rs.getString("recommended"),
                rs.getString("title"),
                rs.getString("goal"),
                rs.getString("project"),
                List.of(rs.getString("first_check"), rs.getString("second_check")),
                List.of(rs.getBoolean("first_done"), rs.getBoolean("second_done")),
                rs.getObject("exercise_id", Long.class),
                rs.getString("exercise_title"),
                rs.getBoolean("accepted"),
                new ArrayList<>());
    }

    @Transactional
    void check(long userId, long stage, int item, boolean checked) {
        if (item < 0 || item > 1) throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_CHECK");
        if (!jdbc.sql(
                        """
       SELECT EXISTS(SELECT FROM career_skill k JOIN published_lesson l ON l.id=k.lesson_id
          JOIN career_stage s ON s.id=k.stage_id JOIN career_track t ON t.slug=s.track WHERE k.stage_id=:stage AND NOT t.archived AND t.live IS NOT NULL)
       """)
                .param("stage", stage)
                .query(Boolean.class)
                .single()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "CAREER_STAGE_NOT_FOUND");
        }
        String sql =
                checked
                        ? "INSERT INTO career_check(user_id,stage_id,item) VALUES (:uid,:stage,:item) ON CONFLICT DO NOTHING"
                        : "DELETE FROM career_check WHERE user_id=:uid AND stage_id=:stage AND item=:item";
        jdbc.sql(sql).param("uid", userId).param("stage", stage).param("item", item).update();
    }
}
