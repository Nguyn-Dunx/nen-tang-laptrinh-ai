package vn.edu.codelearn.platform.tutor;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class TutorInteractionRepository {

    private final JdbcClient jdbc;

    TutorInteractionRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    long recordSuccess(
            long userId,
            TutorViews.Request request,
            int hintLevel,
            int inputTokens,
            int outputTokens,
            int latencyMs) {
        return jdbc.sql(
                        """
                INSERT INTO tutor_interaction (
                    user_id, course_slug, lesson_slug, exercise_id, hint_level,
                    outcome, input_tokens, output_tokens, latency_ms
                ) VALUES (
                    :userId, :courseSlug, :lessonSlug, :exerciseId, :hintLevel,
                    'SUCCESS', :inputTokens, :outputTokens, :latencyMs
                )
                RETURNING id
                """)
                .param("userId", userId)
                .param("courseSlug", request.courseSlug())
                .param("lessonSlug", request.lessonSlug())
                .param("exerciseId", request.exerciseId())
                .param("hintLevel", hintLevel)
                .param("inputTokens", Math.max(inputTokens, 0))
                .param("outputTokens", Math.max(outputTokens, 0))
                .param("latencyMs", Math.max(latencyMs, 0))
                .query(Long.class)
                .single();
    }

    void recordProviderError(
            long userId, TutorViews.Request request, int hintLevel, int latencyMs) {
        jdbc.sql(
                        """
                INSERT INTO tutor_interaction (
                    user_id, course_slug, lesson_slug, exercise_id, hint_level,
                    outcome, input_tokens, output_tokens, latency_ms
                ) VALUES (
                    :userId, :courseSlug, :lessonSlug, :exerciseId, :hintLevel,
                    'PROVIDER_ERROR', 0, 0, :latencyMs
                )
                """)
                .param("userId", userId)
                .param("courseSlug", request.courseSlug())
                .param("lessonSlug", request.lessonSlug())
                .param("exerciseId", request.exerciseId())
                .param("hintLevel", hintLevel)
                .param("latencyMs", Math.max(latencyMs, 0))
                .update();
    }

    boolean updateFeedback(long interactionId, long userId, String feedback) {
        int updated =
                jdbc.sql(
                                """
                        UPDATE tutor_interaction
                        SET feedback = :feedback,
                            feedback_at = CURRENT_TIMESTAMP
                        WHERE id = :id AND user_id = :userId
                        """)
                        .param("feedback", feedback)
                        .param("id", interactionId)
                        .param("userId", userId)
                        .update();
        return updated > 0;
    }
}
