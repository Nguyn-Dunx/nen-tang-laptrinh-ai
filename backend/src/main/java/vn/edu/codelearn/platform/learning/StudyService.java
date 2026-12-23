package vn.edu.codelearn.platform.learning;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Arrays;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.codelearn.platform.identity.CurrentUser;

@Service
class StudyService {
    private static final ZoneId ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private final CurrentUser current;
    private final JdbcClient jdbc;

    StudyService(CurrentUser current, JdbcClient jdbc) {
        this.current = current;
        this.jdbc = jdbc;
    }

    @Transactional
    StudyController.Overview change(int lessons) {
        long id = current.id();
        jdbc.sql(
                        """
                INSERT INTO weekly_learning_goal (user_id,lessons) VALUES (:id,:lessons)
                ON CONFLICT (user_id) DO UPDATE SET lessons=EXCLUDED.lessons
                """)
                .param("id", id)
                .param("lessons", lessons)
                .update();
        return overview(id);
    }

    @Transactional(readOnly = true)
    StudyController.Overview read() {
        return overview(current.id());
    }

    private StudyController.Overview overview(long id) {
        LocalDate now = LocalDate.now(ZONE);
        LocalDate monday = now.with(DayOfWeek.MONDAY);
        int goal =
                jdbc.sql("SELECT lessons FROM weekly_learning_goal WHERE user_id=:id")
                        .param("id", id)
                        .query(Integer.class)
                        .optional()
                        .orElse(3);
        int[] days = new int[7];
        jdbc.sql(
                        """
            SELECT extract(isodow from p.completed_at AT TIME ZONE 'Asia/Ho_Chi_Minh') AS day, count(*) AS total
            FROM lesson_progress p JOIN published_lesson l ON l.id=p.lesson_id
            WHERE p.user_id=:id AND p.completed_at>=:start AND p.completed_at<:end
            GROUP BY 1
            """)
                .param("id", id)
                .param("start", monday.atStartOfDay(ZONE).toOffsetDateTime())
                .param("end", monday.plusWeeks(1).atStartOfDay(ZONE).toOffsetDateTime())
                .query((r, i) -> new int[] {r.getInt("day"), r.getInt("total")})
                .list()
                .forEach(row -> days[row[0] - 1] = row[1]);
        return new StudyController.Overview(
                goal,
                monday,
                now.getDayOfWeek().getValue(),
                Arrays.stream(days).boxed().toList(),
                review(id));
    }

    private java.util.List<StudyController.Review> review(long id) {
        return jdbc.sql(
                        """
           SELECT l.course_slug,l.slug,l.title,r.correct_count,jsonb_array_length(q.questions) AS total
           FROM lesson_quiz_result r JOIN lesson_quiz q ON q.id=r.quiz_id
           JOIN published_lesson l ON l.id=q.lesson_id
           WHERE r.user_id=:id AND r.correct_count<jsonb_array_length(q.questions)
            AND NOT EXISTS (SELECT 1 FROM lesson_quiz newer WHERE newer.lesson_id=q.lesson_id AND newer.id>q.id)
           ORDER BY r.submitted_at DESC,q.id DESC LIMIT 5
           """)
                .param("id", id)
                .query(
                        (r, i) ->
                                new StudyController.Review(
                                        r.getString("course_slug"),
                                        r.getString("slug"),
                                        r.getString("title"),
                                        r.getInt("correct_count"),
                                        r.getInt("total")))
                .list();
    }
}
