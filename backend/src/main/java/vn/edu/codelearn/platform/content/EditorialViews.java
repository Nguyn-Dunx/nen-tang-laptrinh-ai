package vn.edu.codelearn.platform.content;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.time.OffsetDateTime;
import java.util.List;
import org.hibernate.validator.constraints.CodePointLength;

final class EditorialViews {

    private EditorialViews() {}

    enum Status {
        DRAFT,
        IN_REVIEW,
        CHANGES_REQUESTED,
        APPROVED,
        PUBLISHED
    }

    enum Decision {
        APPROVE,
        REQUEST_CHANGES
    }

    record Revision(@NotNull @Positive Long revision) {}

    record Create(
            @NotBlank @Size(max = 100) @Pattern(regexp = "[a-z0-9]+(?:-[a-z0-9]+)*") String slug,
            @NotBlank @CodePointLength(max = 200) String title,
            @NotBlank @CodePointLength(max = 50_000) String bodyMarkdown,
            @Positive Long authorId) {}

    record Revise(
            @NotNull @Positive Long revision,
            @NotBlank @CodePointLength(max = 200) String title,
            @NotBlank @CodePointLength(max = 50_000) String bodyMarkdown) {}

    record Decide(@NotNull Decision decision, @CodePointLength(max = 1500) String comment) {}

    record Assignment(long id, String email) {}

    record Assignments(List<Assignment> authors) {}

    record Author(long id, String email, boolean emailVerified) {}

    record Course(long courseId, String slug, String title, boolean canCreateLesson) {}

    record Page<T>(List<T> items, int page, int size, long totalElements) {}

    record Draft(
            long id,
            long courseId,
            String courseSlug,
            long authorId,
            String slug,
            String title,
            String bodyMarkdown,
            Long lessonId,
            long revision,
            Status status,
            OffsetDateTime updatedAt) {}

    record Review(
            long id,
            long draftId,
            long courseId,
            String courseSlug,
            long authorId,
            String authorEmail,
            String lessonSlug,
            long revision,
            String title,
            Status status,
            OffsetDateTime submittedAt,
            Long decidedBy,
            OffsetDateTime decidedAt,
            String comment,
            Long publishedBy,
            OffsetDateTime publishedAt,
            Long restoredFromReviewId) {}

    record Snapshot(Review review, String bodyMarkdown, OffsetDateTime targetUpdatedAt) {}

    record PublicLesson(long id, String title, String bodyMarkdown, OffsetDateTime publishedAt) {}

    record DecisionEvent(Status status, long actorId, String comment, OffsetDateTime decidedAt) {}

    record ReviewDetail(
            Review review,
            String bodyMarkdown,
            PublicLesson publicLesson,
            List<DecisionEvent> decisions) {}

    record Target(
            long id,
            String title,
            String bodyMarkdown,
            OffsetDateTime publishedAt,
            OffsetDateTime updatedAt,
            boolean visible) {}
}
