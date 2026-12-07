package vn.edu.codelearn.platform.sandbox;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Positive;
import java.net.URI;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.codelearn.platform.sandbox.ExerciseDraftViews.Content;
import vn.edu.codelearn.platform.sandbox.ExerciseDraftViews.Draft;
import vn.edu.codelearn.platform.sandbox.ExerciseDraftViews.Page;
import vn.edu.codelearn.platform.sandbox.ExerciseDraftViews.Revision;
import vn.edu.codelearn.platform.sandbox.ExerciseDraftViews.Update;

@RestController
@RequestMapping("/api/v1/admin/courses/{courseSlug}/lessons/{lessonSlug}/exercise-drafts")
class ExerciseDraftController {

    private final ExerciseDraftService drafts;

    ExerciseDraftController(ExerciseDraftService drafts) {
        this.drafts = drafts;
    }

    @GetMapping
    Page list(
            @PathVariable String courseSlug,
            @PathVariable String lessonSlug,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(50) int size) {
        return drafts.list(courseSlug, lessonSlug, page, size);
    }

    @PostMapping
    ResponseEntity<Draft> create(
            @PathVariable String courseSlug,
            @PathVariable String lessonSlug,
            @Valid @RequestBody Content content) {
        var result = drafts.create(courseSlug, lessonSlug, content);
        var location =
                URI.create(
                        "/api/v1/admin/courses/"
                                + courseSlug
                                + "/lessons/"
                                + lessonSlug
                                + "/exercise-drafts/"
                                + result.id());
        return ResponseEntity.created(location).body(result);
    }

    @GetMapping("/{draftId}")
    Draft read(
            @PathVariable String courseSlug,
            @PathVariable String lessonSlug,
            @PathVariable @Positive long draftId) {
        return drafts.get(courseSlug, lessonSlug, draftId);
    }

    @PutMapping("/{draftId}")
    Draft save(
            @PathVariable String courseSlug,
            @PathVariable String lessonSlug,
            @PathVariable @Positive long draftId,
            @Valid @RequestBody Update input) {
        return drafts.revise(courseSlug, lessonSlug, draftId, input);
    }

    @PostMapping("/{draftId}/publication")
    Draft publish(
            @PathVariable String courseSlug,
            @PathVariable String lessonSlug,
            @PathVariable @Positive long draftId,
            @Valid @RequestBody Revision input) {
        return drafts.publish(courseSlug, lessonSlug, draftId, input.revision());
    }
}
