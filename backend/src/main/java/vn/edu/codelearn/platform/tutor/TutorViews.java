package vn.edu.codelearn.platform.tutor;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import org.hibernate.validator.constraints.CodePointLength;

final class TutorViews {

    private TutorViews() {}

    record Request(
            @NotBlank @Size(max = 100) String courseSlug,
            @NotBlank @Size(max = 100) String lessonSlug,
            @Positive Long exerciseId,
            @NotBlank @CodePointLength(max = 1000) String question) {

        @Override
        public String toString() {
            return "TutorRequest[redacted]";
        }
    }

    record Hint(Long interactionId, String answer, int hintLevel) {}

    enum Feedback {
        HELPFUL,
        NOT_HELPFUL
    }

    record FeedbackRequest(@NotNull Feedback feedback) {}

    record FeedbackResponse(long interactionId, Feedback feedback) {}
}
