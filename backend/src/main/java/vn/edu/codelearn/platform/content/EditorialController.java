package vn.edu.codelearn.platform.content;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.net.URI;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1")
class EditorialController {

    private final EditorialService drafts;
    private final EditorialReviewService reviews;

    EditorialController(EditorialService drafts, EditorialReviewService reviews) {
        this.drafts = drafts;
        this.reviews = reviews;
    }

    @GetMapping("/author/courses")
    EditorialViews.Page<EditorialViews.Course> courses(
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(50) int size) {
        return drafts.listCourses(page, size);
    }

    @GetMapping("/author/courses/{courseId}/lesson-drafts")
    EditorialViews.Page<EditorialViews.Draft> drafts(
            @PathVariable @Positive long courseId,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(50) int size) {
        return drafts.listDrafts(courseId, page, size);
    }

    @PostMapping("/author/courses/{courseId}/lesson-drafts")
    ResponseEntity<EditorialViews.Draft> create(
            @PathVariable @Positive long courseId,
            @Valid @RequestBody EditorialViews.Create input) {
        var draft = drafts.create(courseId, input);
        return ResponseEntity.created(URI.create("/api/v1/author/lesson-drafts/" + draft.id()))
                .body(draft);
    }

    @GetMapping("/author/lesson-drafts/{draftId}")
    EditorialViews.Draft read(@PathVariable @Positive long draftId) {
        return drafts.read(draftId);
    }

    @PutMapping("/author/lesson-drafts/{draftId}")
    EditorialViews.Draft update(
            @PathVariable @Positive long draftId, @Valid @RequestBody EditorialViews.Revise input) {
        return drafts.revise(draftId, input);
    }

    @PostMapping("/author/lesson-drafts/{draftId}/review-submissions")
    ResponseEntity<EditorialViews.Review> submit(
            @PathVariable @Positive long draftId,
            @Valid @RequestBody EditorialViews.Revision input) {
        var review = drafts.submit(draftId, input.revision());
        var location =
                URI.create("/api/v1/author/lesson-drafts/" + draftId + "/reviews/" + review.id());
        return ResponseEntity.created(location).body(review);
    }

    @GetMapping("/author/lesson-drafts/{draftId}/reviews")
    EditorialViews.Page<EditorialViews.Review> history(
            @PathVariable @Positive long draftId,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(50) int size) {
        return drafts.history(draftId, page, size);
    }

    @GetMapping("/author/lesson-drafts/{draftId}/reviews/{reviewId}")
    EditorialViews.Review ownReview(
            @PathVariable @Positive long draftId, @PathVariable @Positive long reviewId) {
        return drafts.ownReview(draftId, reviewId);
    }

    @GetMapping("/admin/review-queue")
    EditorialViews.Page<EditorialViews.Review> queue(
            @RequestParam(defaultValue = "IN_REVIEW") EditorialViews.Status status,
            @RequestParam(required = false) @Positive Long courseId,
            @RequestParam(required = false) @Positive Long authorId,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(50) int size) {
        return reviews.queue(status, courseId, authorId, page, size);
    }

    @GetMapping("/admin/reviews/{reviewId}")
    EditorialViews.ReviewDetail review(@PathVariable @Positive long reviewId) {
        return reviews.read(reviewId);
    }

    @PostMapping("/admin/reviews/{reviewId}/decisions")
    EditorialViews.Review decide(
            @PathVariable @Positive long reviewId,
            @Valid @RequestBody EditorialViews.Decide decision) {
        return reviews.decide(reviewId, decision);
    }

    @PostMapping("/admin/reviews/{reviewId}/publication")
    EditorialViews.Review publish(@PathVariable @Positive long reviewId) {
        return reviews.publish(reviewId);
    }

    @PostMapping("/admin/reviews/{reviewId}/restorations")
    ResponseEntity<EditorialViews.Review> restore(
            @PathVariable @Positive long reviewId,
            @Valid @RequestBody EditorialViews.Revision input) {
        var review = reviews.restore(reviewId, input.revision());
        return ResponseEntity.created(URI.create("/api/v1/admin/reviews/" + review.id()))
                .body(review);
    }

    @GetMapping("/admin/authors")
    EditorialViews.Page<EditorialViews.Author> listAuthors(
            @RequestParam(required = false) @Size(max = 254) String query,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(50) int size) {
        return drafts.listAuthors(query, page, size);
    }

    @GetMapping("/admin/courses/{courseSlug}/authors")
    EditorialViews.Assignments authors(@PathVariable String courseSlug) {
        return drafts.assignments(courseSlug);
    }

    @PutMapping("/admin/courses/{courseSlug}/authors/{authorId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void assign(@PathVariable String courseSlug, @PathVariable @Positive long authorId) {
        drafts.assign(courseSlug, authorId, true);
    }

    @DeleteMapping("/admin/courses/{courseSlug}/authors/{authorId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void remove(@PathVariable String courseSlug, @PathVariable @Positive long authorId) {
        drafts.assign(courseSlug, authorId, false);
    }
}
