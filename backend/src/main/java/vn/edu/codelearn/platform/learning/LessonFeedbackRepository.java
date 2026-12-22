package vn.edu.codelearn.platform.learning;

import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class LessonFeedbackRepository {
    private final JdbcClient jdbc;

    LessonFeedbackRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    boolean record(String courseSlug, String lessonSlug, UUID responseId, boolean helpful) {
        return jdbc.sql(
                        """
                WITH target AS (
                    SELECT id FROM published_lesson WHERE course_slug = :course AND slug = :lesson
                ), vote AS (
                    INSERT INTO lesson_feedback (lesson_id, response_id, helpful)
                    SELECT id, :responseId, :helpful FROM target
                    ON CONFLICT (lesson_id, response_id) DO NOTHING
                )
                SELECT EXISTS (SELECT 1 FROM target)
                """)
                .param("course", courseSlug)
                .param("lesson", lessonSlug)
                .param("responseId", responseId)
                .param("helpful", helpful)
                .query(Boolean.class)
                .single();
    }
}
