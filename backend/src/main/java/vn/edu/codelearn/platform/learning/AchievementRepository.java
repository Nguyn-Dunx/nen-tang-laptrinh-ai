package vn.edu.codelearn.platform.learning;

import java.time.OffsetDateTime;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class AchievementRepository {
    private final JdbcClient jdbc;

    AchievementRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    List<LearningAchievement> list(long userId) {
        return jdbc.sql(
                        """
                SELECT code, earned_at FROM learning_achievement
                WHERE user_id = :userId ORDER BY earned_at, code
                """)
                .param("userId", userId)
                .query(
                        (row, index) ->
                                new LearningAchievement(
                                        LearningAchievement.Code.valueOf(row.getString("code")),
                                        row.getObject("earned_at", OffsetDateTime.class)))
                .list();
    }

    void grant(long userId, LearningAchievement.Code code) {
        jdbc.sql(
                        """
                INSERT INTO learning_achievement (user_id, code) VALUES (:userId, :code)
                ON CONFLICT (user_id, code) DO NOTHING
                """)
                .param("userId", userId)
                .param("code", code.name())
                .update();
    }

    void grantCompletedCourse(long userId, String courseSlug) {
        jdbc.sql(
                        """
                INSERT INTO learning_achievement (user_id, code)
                SELECT :userId, 'FIRST_COURSE'
                FROM published_lesson lesson
                LEFT JOIN lesson_progress progress ON progress.lesson_id = lesson.id AND progress.user_id = :userId
                WHERE lesson.course_slug = :courseSlug
                HAVING COUNT(*) > 0 AND COUNT(*) = COUNT(progress.completed_at)
                ON CONFLICT (user_id, code) DO NOTHING
                """)
                .param("userId", userId)
                .param("courseSlug", courseSlug)
                .update();
    }
}
