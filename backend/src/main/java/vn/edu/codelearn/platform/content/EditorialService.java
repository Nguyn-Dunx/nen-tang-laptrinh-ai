package vn.edu.codelearn.platform.content;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.codelearn.platform.common.ApiException;
import vn.edu.codelearn.platform.identity.AuthorDirectory;
import vn.edu.codelearn.platform.identity.CurrentUser;
import vn.edu.codelearn.platform.identity.CurrentUser.Actor;

@Service
class EditorialService {

    private final EditorialRepository drafts;
    private final ReviewRepository reviews;
    private final CourseAdminRepository courses;
    private final CurrentUser currentUser;
    private final AuthorDirectory authors;

    EditorialService(
            EditorialRepository drafts,
            ReviewRepository reviews,
            CourseAdminRepository courses,
            CurrentUser currentUser,
            AuthorDirectory authors) {
        this.drafts = drafts;
        this.reviews = reviews;
        this.courses = courses;
        this.currentUser = currentUser;
        this.authors = authors;
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    EditorialViews.Page<EditorialViews.Course> listCourses(int page, int size) {
        return drafts.listCourses(currentUser.actor(), page, size);
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    EditorialViews.Page<EditorialViews.Draft> listDrafts(long courseId, int page, int size) {
        var actor = currentUser.actor();
        requireCourse(actor, courseId);
        return drafts.listDrafts(actor, courseId, page, size);
    }

    @Transactional
    EditorialViews.Draft create(long courseId, EditorialViews.Create input) {
        var actor = currentUser.actor();
        String slug = requireCourse(actor, courseId);
        lockCourse(slug);
        requireCourse(actor, courseId);
        long owner = ownerFor(actor, courseId, input.authorId());
        var target = drafts.findTarget(courseId, input.slug());
        if (target.isPresent() && !actor.admin()) {
            throw conflict("LESSON_SLUG_TAKEN");
        }
        var lesson =
                new CourseAdminDtos.CreateLesson(input.slug(), input.title(), input.bodyMarkdown());
        long id =
                drafts.insertDraft(
                                courseId,
                                owner,
                                target.map(EditorialViews.Target::id).orElse(null),
                                lesson)
                        .orElseThrow(() -> conflict("LESSON_SLUG_TAKEN"));
        return draft(id, false);
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    EditorialViews.Draft read(long id) {
        return ownedDraft(id, currentUser.actor(), false);
    }

    @Transactional
    EditorialViews.Draft revise(long id, EditorialViews.Revise input) {
        var draft = ownedDraft(id, currentUser.actor(), true);
        requireRevision(draft, input.revision());
        if (draft.status() == EditorialViews.Status.IN_REVIEW
                || draft.status() == EditorialViews.Status.APPROVED) {
            throw conflict("REVIEW_STATE_CONFLICT");
        }
        drafts.revise(id, input.title(), input.bodyMarkdown());
        return draft(id, false);
    }

    @Transactional
    EditorialViews.Review submit(long id, long revision) {
        var actor = currentUser.actor();
        var draft = ownedDraft(id, actor, true);
        requireRevision(draft, revision);
        if (draft.status() != EditorialViews.Status.DRAFT) {
            throw conflict("REVIEW_STATE_CONFLICT");
        }
        var target =
                drafts.findTarget(draft.courseId(), draft.slug())
                        .map(EditorialViews.Target::updatedAt)
                        .orElse(null);
        long review = reviews.snapshot(draft, actor.id(), target, null);
        drafts.setStatus(id, EditorialViews.Status.IN_REVIEW);
        return reviews.find(review).orElseThrow().review();
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    EditorialViews.Page<EditorialViews.Review> history(long draftId, int page, int size) {
        ownedDraft(draftId, currentUser.actor(), false);
        return reviews.history(draftId, page, size);
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    EditorialViews.Review ownReview(long draftId, long reviewId) {
        ownedDraft(draftId, currentUser.actor(), false);
        return reviews.find(reviewId)
                .map(EditorialViews.Snapshot::review)
                .filter(review -> review.draftId() == draftId)
                .orElseThrow(() -> missing("REVIEW_NOT_FOUND"));
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    EditorialViews.Page<EditorialViews.Author> listAuthors(String query, int page, int size) {
        requireAdmin();
        var result = authors.listAuthors(query, page, size);
        var items =
                result.items().stream()
                        .map(
                                author ->
                                        new EditorialViews.Author(
                                                author.id(),
                                                author.email(),
                                                author.emailVerified()))
                        .toList();
        return new EditorialViews.Page<>(items, page, size, result.totalElements());
    }

    @Transactional(readOnly = true)
    EditorialViews.Assignments assignments(String courseSlug) {
        requireAdmin();
        var course = courses.findCourse(courseSlug).orElseThrow(() -> missing("COURSE_NOT_FOUND"));
        return new EditorialViews.Assignments(drafts.listAssignments(course.id()));
    }

    @Transactional
    void assign(String slug, long authorId, boolean assigned) {
        long admin = requireAdmin();
        long course = lockCourse(slug).id();
        if (!assigned) {
            drafts.unassign(course, authorId);
        } else if (!drafts.assign(course, authorId, admin)) {
            throw missing("AUTHOR_NOT_FOUND");
        }
    }

    EditorialViews.Draft draft(long id, boolean lock) {
        return drafts.draft(id, lock).orElseThrow(() -> missing("LESSON_DRAFT_NOT_FOUND"));
    }

    CourseAdminDtos.CourseRow lockCourse(String slug) {
        return courses.lockCourse(slug).orElseThrow(() -> missing("COURSE_NOT_FOUND"));
    }

    long requireAdmin() {
        var actor = currentUser.actor();
        if (!actor.admin()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN");
        }
        return actor.id();
    }

    private EditorialViews.Draft ownedDraft(long id, Actor actor, boolean lock) {
        var draft = draft(id, lock);
        if (!actor.admin()
                && (draft.authorId() != actor.id()
                        || drafts.accessibleCourse(actor, draft.courseId()).isEmpty())) {
            throw missing("LESSON_DRAFT_NOT_FOUND");
        }
        return draft;
    }

    private long ownerFor(Actor actor, long courseId, Long requestedAuthor) {
        if (requestedAuthor == null) {
            return actor.id();
        }
        if (!actor.admin()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN");
        }
        requireCourse(new Actor(requestedAuthor, false), courseId);
        return requestedAuthor;
    }

    private String requireCourse(Actor actor, long courseId) {
        return drafts.accessibleCourse(actor, courseId)
                .orElseThrow(() -> missing("COURSE_NOT_FOUND"));
    }

    static void requireRevision(EditorialViews.Draft draft, long revision) {
        if (draft.revision() != revision) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "DRAFT_REVISION_CONFLICT",
                    java.util.Map.of("currentRevision", draft.revision()));
        }
    }

    static ApiException missing(String code) {
        return new ApiException(HttpStatus.NOT_FOUND, code);
    }

    static ApiException conflict(String code) {
        return new ApiException(HttpStatus.CONFLICT, code);
    }
}
