package vn.edu.codelearn.platform.content;

import static vn.edu.codelearn.platform.content.EditorialService.conflict;
import static vn.edu.codelearn.platform.content.EditorialService.missing;
import static vn.edu.codelearn.platform.content.EditorialService.requireRevision;

import java.util.Objects;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.codelearn.platform.common.ApiException;

@Service
class EditorialReviewService {

    private final EditorialService editorial;
    private final EditorialRepository lessons;
    private final ReviewRepository reviews;

    EditorialReviewService(
            EditorialService editorial, EditorialRepository lessons, ReviewRepository reviews) {
        this.editorial = editorial;
        this.lessons = lessons;
        this.reviews = reviews;
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    EditorialViews.Page<EditorialViews.Review> queue(
            EditorialViews.Status status, Long courseId, Long authorId, int page, int size) {
        editorial.requireAdmin();
        if (status == EditorialViews.Status.DRAFT) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR");
        }
        return reviews.queue(status, courseId, authorId, page, size);
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    EditorialViews.ReviewDetail read(long reviewId) {
        editorial.requireAdmin();
        var snapshot = snapshot(reviewId);
        var review = snapshot.review();
        var active =
                lessons.findTarget(review.courseId(), review.lessonSlug())
                        .filter(EditorialViews.Target::visible)
                        .map(
                                target ->
                                        new EditorialViews.PublicLesson(
                                                target.id(),
                                                target.title(),
                                                target.bodyMarkdown(),
                                                target.publishedAt()));
        return new EditorialViews.ReviewDetail(
                review, snapshot.bodyMarkdown(), active.orElse(null), reviews.decisions(reviewId));
    }

    @Transactional
    EditorialViews.Review decide(long reviewId, EditorialViews.Decide input) {
        long admin = editorial.requireAdmin();
        var draft = editorial.draft(snapshot(reviewId).review().draftId(), true);
        var review = snapshot(reviewId).review();
        boolean approved = input.decision() == EditorialViews.Decision.APPROVE;
        var expected =
                !approved && review.status() == EditorialViews.Status.APPROVED
                        ? EditorialViews.Status.APPROVED
                        : EditorialViews.Status.IN_REVIEW;
        requireState(draft, review, expected);
        String comment = input.comment() == null ? null : input.comment().strip();
        if (!approved && (comment == null || comment.isEmpty())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "REVIEW_COMMENT_REQUIRED");
        }
        var outcome =
                approved ? EditorialViews.Status.APPROVED : EditorialViews.Status.CHANGES_REQUESTED;
        reviews.decide(reviewId, outcome, admin, comment);
        lessons.setStatus(draft.id(), outcome);
        return snapshot(reviewId).review();
    }

    @Transactional
    EditorialViews.Review publish(long reviewId) {
        long admin = editorial.requireAdmin();
        var draft = lockForPublication(snapshot(reviewId).review());
        var snapshot = snapshot(reviewId);
        if (snapshot.review().status() == EditorialViews.Status.PUBLISHED) {
            return snapshot.review();
        }
        requireState(draft, snapshot.review(), EditorialViews.Status.APPROVED);
        requireOriginalTarget(draft, snapshot);
        return publishSnapshot(draft, snapshot, admin);
    }

    @Transactional
    EditorialViews.Review restore(long reviewId, long expectedRevision) {
        long admin = editorial.requireAdmin();
        var original = snapshot(reviewId);
        var draft = lockForPublication(original.review());
        requireRevision(draft, expectedRevision);
        if (original.review().status() != EditorialViews.Status.PUBLISHED
                || draft.status() != EditorialViews.Status.PUBLISHED) {
            throw conflict("REVIEW_STATE_CONFLICT");
        }
        var target =
                lessons.findTarget(draft.courseId(), draft.slug())
                        .orElseThrow(() -> conflict("CONTENT_TARGET_CHANGED"));
        if (!Objects.equals(draft.lessonId(), target.id())) {
            throw conflict("CONTENT_TARGET_CHANGED");
        }
        lessons.revise(draft.id(), original.review().title(), original.bodyMarkdown());
        var restored = editorial.draft(draft.id(), false);
        long newReview = reviews.snapshot(restored, admin, target.updatedAt(), reviewId);
        reviews.decide(newReview, EditorialViews.Status.APPROVED, admin, null);
        return publishSnapshot(restored, snapshot(newReview), admin);
    }

    private EditorialViews.Draft lockForPublication(EditorialViews.Review review) {
        // Matches the course lock used by all live lesson writers.
        editorial.lockCourse(review.courseSlug());
        return editorial.draft(review.draftId(), true);
    }

    private EditorialViews.Review publishSnapshot(
            EditorialViews.Draft draft, EditorialViews.Snapshot snapshot, long admin) {
        long lessonId = lessons.applyPublication(draft, snapshot);
        long reviewId = snapshot.review().id();
        reviews.publish(reviewId, admin);
        lessons.markPublished(draft.id(), lessonId);
        return snapshot(reviewId).review();
    }

    private void requireOriginalTarget(
            EditorialViews.Draft draft, EditorialViews.Snapshot snapshot) {
        var current = lessons.findTarget(draft.courseId(), draft.slug());
        Long currentId = current.map(EditorialViews.Target::id).orElse(null);
        var currentUpdatedAt = current.map(EditorialViews.Target::updatedAt).orElse(null);
        if (!Objects.equals(draft.lessonId(), currentId)
                || !Objects.equals(snapshot.targetUpdatedAt(), currentUpdatedAt)) {
            throw conflict("CONTENT_TARGET_CHANGED");
        }
    }

    private void requireState(
            EditorialViews.Draft draft,
            EditorialViews.Review review,
            EditorialViews.Status expected) {
        requireRevision(draft, review.revision());
        if (review.status() != expected || draft.status() != expected) {
            throw conflict("REVIEW_STATE_CONFLICT");
        }
    }

    private EditorialViews.Snapshot snapshot(long id) {
        return reviews.find(id).orElseThrow(() -> missing("REVIEW_NOT_FOUND"));
    }
}
