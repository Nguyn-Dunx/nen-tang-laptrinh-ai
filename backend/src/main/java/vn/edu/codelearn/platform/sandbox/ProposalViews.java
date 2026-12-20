package vn.edu.codelearn.platform.sandbox;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.time.OffsetDateTime;
import java.util.List;
import org.springframework.http.HttpStatus;
import vn.edu.codelearn.platform.common.ApiException;
import vn.edu.codelearn.platform.learning.QuizBank.Question;

final class ProposalViews {
    private ProposalViews() {}

    enum State {
        DRAFT,
        CHECKING,
        CHECK_FAILED,
        VERIFIED,
        IN_REVIEW,
        CHANGES_REQUESTED,
        APPROVED,
        PUBLISHED
    }

    enum Decision {
        REQUEST_CHANGES,
        APPROVE,
        PUBLISH
    }

    record Target(long lessonId, String courseTitle, String lessonTitle) {}

    record Document(
            @Valid ExerciseDraftViews.Content exercise,
            @Size(min = 1, max = 10) List<@Valid @NotNull Question> questions) {
        String kind() {
            if ((exercise == null) == (questions == null)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR");
            }
            if (questions != null) {
                questions.forEach(Question::validate);
            }
            return exercise == null ? "QUIZ" : "EXERCISE";
        }

        @Override
        public String toString() {
            return "ProposalDocument[redacted]";
        }
    }

    record Create(@Positive long lessonId, @NotNull @Valid Document document) {}

    record Edit(@Positive long revision, @NotNull @Valid Document document) {}

    record Action(@Positive long revision) {}

    record Review(
            @Positive long revision,
            @NotNull Decision decision,
            @Size(max = 1500) String comment) {}

    record Summary(
            long id,
            long revision,
            long authorId,
            Target target,
            String kind,
            String title,
            State state) {}

    record Page(List<Summary> items, int page, int size, long totalElements) {}

    record Event(long revision, State state, String comment, OffsetDateTime createdAt) {}

    record Detail(
            Summary summary,
            Document document,
            int checked,
            String checkError,
            Long exerciseId,
            Long quizId,
            List<Event> events) {}

    record Stored(
            Summary summary,
            Document document,
            Long baseQuizId,
            int checked,
            String checkError,
            Long exerciseId,
            Long quizId) {}
}
