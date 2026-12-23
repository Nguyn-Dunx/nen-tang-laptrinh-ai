package vn.edu.codelearn.platform.learning;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import vn.edu.codelearn.platform.common.ApiException;

@Repository
class StudyPlan {
    enum Experience {
        NEW,
        FAMILIAR
    }

    enum Focus {
        LEARN,
        PRACTICE
    }

    record Preferences(
            @NotBlank @Size(max = 160) String courseSlug,
            @NotNull Experience experience,
            @NotNull Focus focus) {}

    record Step(String lessonSlug, String title, Long exerciseId, boolean started) {}

    record Plan(Preferences preferences, String courseTitle, Step next) {}

    private final JdbcClient jdbc;

    StudyPlan(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    void save(long user, Preferences input) {
        int rows =
                jdbc.sql(
                                """
            INSERT INTO learning_plan(user_id,course_id,experience,focus)
            SELECT :user,l.course_id,:experience,:focus FROM published_lesson l
            WHERE l.course_slug=:slug LIMIT 1
            ON CONFLICT(user_id) DO UPDATE SET course_id=excluded.course_id,
             experience=excluded.experience,focus=excluded.focus
            """)
                        .param("user", user)
                        .param("slug", input.courseSlug())
                        .param("experience", input.experience().name())
                        .param("focus", input.focus().name())
                        .update();
        if (rows == 0) throw new ApiException(HttpStatus.NOT_FOUND, "COURSE_NOT_FOUND");
    }

    Plan read(long user) {
        return jdbc.sql(
                        """
            SELECT c.slug,c.title,p.experience,p.focus FROM learning_plan p JOIN course c ON c.id=p.course_id
            WHERE p.user_id=:user AND EXISTS(SELECT FROM published_lesson l WHERE l.course_id=c.id)
            """)
                .param("user", user)
                .query(
                        (r, i) ->
                                new Plan(
                                        new Preferences(
                                                r.getString("slug"),
                                                Experience.valueOf(r.getString("experience")),
                                                Focus.valueOf(r.getString("focus"))),
                                        r.getString("title"),
                                        null))
                .optional()
                .map(p -> new Plan(p.preferences(), p.courseTitle(), choose(user, p.preferences())))
                .orElse(null);
    }

    private Step choose(long user, Preferences preferences) {
        return jdbc.sql(
                        """
            SELECT l.slug,l.title,t.id AS exercise_id,p.last_viewed_at IS NOT NULL AS started
            FROM published_lesson l LEFT JOIN lesson_progress p ON p.lesson_id=l.id AND p.user_id=:user
            LEFT JOIN LATERAL (
              SELECT e.id FROM exercise e WHERE e.lesson_id=l.id AND :practice
              AND NOT EXISTS(SELECT FROM submission s WHERE s.user_id=:user AND s.exercise_id=e.id
                  AND s.status='DONE' AND s.verdict='ACCEPTED')
              ORDER BY e.id LIMIT 1
            ) t ON true
            WHERE l.course_slug=:slug AND (p.completed_at IS NULL OR t.id IS NOT NULL)
            ORDER BY t.id IS NULL,
              CASE WHEN :familiar THEN p.last_viewed_at END DESC NULLS LAST,l.position
            LIMIT 1
            """)
                .param("user", user)
                .param("slug", preferences.courseSlug())
                .param("practice", preferences.focus() == Focus.PRACTICE)
                .param("familiar", preferences.experience() == Experience.FAMILIAR)
                .query(
                        (r, i) ->
                                new Step(
                                        r.getString("slug"),
                                        r.getString("title"),
                                        r.getObject("exercise_id", Long.class),
                                        r.getBoolean("started")))
                .optional()
                .orElse(null);
    }
}
