package vn.edu.codelearn.platform.learning;

import jakarta.validation.constraints.NotNull;
import java.util.UUID;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import vn.edu.codelearn.platform.common.ApiException;
import vn.edu.codelearn.platform.common.RedisWindowRateLimiter;

@Service
class LessonFeedbackService {
    private static final int WINDOW_SECONDS = 60;
    private static final int SESSION_REQUESTS = 6;
    private static final int TOTAL_REQUESTS = 300;

    private final LessonFeedbackRepository feedback;
    private final RedisWindowRateLimiter limits;

    LessonFeedbackService(LessonFeedbackRepository feedback, RedisWindowRateLimiter limits) {
        this.feedback = feedback;
        this.limits = limits;
    }

    void submit(String courseSlug, String lessonSlug, String bucket, Vote vote) {
        checkLimit(bucket);
        if (!feedback.record(courseSlug, lessonSlug, vote.responseId(), vote.helpful())) {
            throw new ApiException(HttpStatus.NOT_FOUND, "LESSON_NOT_FOUND");
        }
    }

    private void checkLimit(String bucket) {
        try {
            if (!limits.allow("lesson-feedback:session:" + bucket, SESSION_REQUESTS, WINDOW_SECONDS)
                    || !limits.allow("lesson-feedback:total", TOTAL_REQUESTS, WINDOW_SECONDS)) {
                throw new ApiException(
                        HttpStatus.TOO_MANY_REQUESTS, "LESSON_FEEDBACK_RATE_LIMITED");
            }
        } catch (DataAccessException exception) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "LESSON_FEEDBACK_UNAVAILABLE");
        }
    }

    record Vote(@NotNull UUID responseId, @NotNull Boolean helpful) {}
}
