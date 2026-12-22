package vn.edu.codelearn.platform.learning;

import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.util.WebUtils;

@RestController
class LessonFeedbackController {
    private static final String BUCKET_ATTRIBUTE =
            LessonFeedbackController.class.getName() + ".bucket";

    private final LessonFeedbackService feedback;

    LessonFeedbackController(LessonFeedbackService feedback) {
        this.feedback = feedback;
    }

    @PostMapping("/api/v1/courses/{courseSlug}/lessons/{lessonSlug}/feedback")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void submit(
            @PathVariable String courseSlug,
            @PathVariable String lessonSlug,
            HttpSession session,
            @Valid @RequestBody LessonFeedbackService.Vote vote) {
        feedback.submit(courseSlug, lessonSlug, bucket(session), vote);
    }

    private String bucket(HttpSession session) {
        synchronized (WebUtils.getSessionMutex(session)) {
            if (session.getAttribute(BUCKET_ATTRIBUTE) instanceof String bucket) return bucket;
            String bucket = UUID.randomUUID().toString();
            session.setAttribute(BUCKET_ATTRIBUTE, bucket);
            return bucket;
        }
    }
}
