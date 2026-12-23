package vn.edu.codelearn.platform.learning;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.json.JsonMapper;
import vn.edu.codelearn.platform.common.ApiException;

@Repository
class LessonQuizRepository {
    record Score(List<Integer> answers, int correct, int best, int attempts) {}

    record Quiz(Long id, List<QuizBank.Question> questions, Score score) {}

    private final JdbcClient jdbc;
    private final JsonMapper json;

    LessonQuizRepository(JdbcClient jdbc, JsonMapper json) {
        this.jdbc = jdbc;
        this.json = json;
    }

    Quiz load(String course, String lesson, long user, boolean lock) {
        if (lock) {
            jdbc.sql(
                            """
                SELECT id FROM published_lesson WHERE course_slug=:course AND slug=:lesson FOR SHARE
                """)
                    .param("course", course)
                    .param("lesson", lesson)
                    .query(Long.class)
                    .optional()
                    .orElseThrow(LessonQuizRepository::missing);
        }
        return jdbc.sql(
                        """
            SELECT q.id,q.questions,r.answers,r.correct_count,r.best_count,r.attempts
            FROM published_lesson l LEFT JOIN LATERAL (
              SELECT id,questions FROM lesson_quiz WHERE lesson_id=l.id ORDER BY id DESC LIMIT 1
            ) q ON true
            LEFT JOIN lesson_quiz_result r ON r.quiz_id=q.id AND r.user_id=:user
            WHERE l.course_slug=:course AND l.slug=:lesson
            """)
                .param("course", course)
                .param("lesson", lesson)
                .param("user", user)
                .query(
                        (r, i) ->
                                new Quiz(
                                        r.getObject("id", Long.class),
                                        r.getString("questions") == null
                                                ? List.of()
                                                : List.of(
                                                        json.readValue(
                                                                r.getString("questions"),
                                                                QuizBank.Question[].class)),
                                        r.getString("answers") == null ? null : score(r)))
                .optional()
                .orElseThrow(LessonQuizRepository::missing);
    }

    Score record(long user, long quiz, List<Integer> answers, int count) {
        Score saved =
                jdbc.sql(
                                """
            INSERT INTO lesson_quiz_result AS previous(user_id,quiz_id,answers,correct_count,best_count)
            VALUES (:user,:quiz,CAST(:answers AS jsonb),:count,:count)
            ON CONFLICT (user_id,quiz_id) DO UPDATE SET answers=excluded.answers,
              correct_count=excluded.correct_count,best_count=greatest(previous.best_count,excluded.correct_count),
              attempts=previous.attempts+1,submitted_at=DEFAULT
            RETURNING answers,correct_count,best_count,attempts
            """)
                        .param("user", user)
                        .param("quiz", quiz)
                        .param("answers", json.writeValueAsString(answers))
                        .param("count", count)
                        .query((r, i) -> score(r))
                        .single();
        jdbc.sql(
                        """
            INSERT INTO quiz_study_day(user_id,day,lesson_id)
            SELECT r.user_id,(r.submitted_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date,q.lesson_id
            FROM lesson_quiz_result r JOIN lesson_quiz q ON q.id=r.quiz_id
            WHERE r.user_id=:user AND r.quiz_id=:quiz ON CONFLICT DO NOTHING
            """)
                .param("user", user)
                .param("quiz", quiz)
                .update();
        return saved;
    }

    private Score score(ResultSet r) throws SQLException {
        return new Score(
                List.of(json.readValue(r.getString("answers"), Integer[].class)),
                r.getInt("correct_count"),
                r.getInt("best_count"),
                r.getInt("attempts"));
    }

    private static ApiException missing() {
        return new ApiException(HttpStatus.NOT_FOUND, "LESSON_NOT_FOUND");
    }
}
