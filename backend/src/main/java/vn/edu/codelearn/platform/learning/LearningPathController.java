package vn.edu.codelearn.platform.learning;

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

@RestController
@RequestMapping("/api/v1")
class LearningPathController {

    private final LearningPathService learningPaths;

    LearningPathController(LearningPathService learningPaths) {
        this.learningPaths = learningPaths;
    }

    @GetMapping("/learning-paths")
    LearningPathViews.Page<LearningPathViews.Item> readAll(
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(50) int size) {
        return learningPaths.list(page, size);
    }

    @GetMapping("/learning-paths/{slug}")
    LearningPathViews.Path read(@PathVariable String slug) {
        return learningPaths.read(slug);
    }

    @GetMapping("/learning-paths/{slug}/placement")
    LearningPathViews.Placement placement(@PathVariable String slug) {
        return learningPaths.placement(slug);
    }

    @GetMapping("/admin/learning-paths")
    LearningPathViews.Page<LearningPathViews.DraftItem> drafts(
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(50) int size) {
        return learningPaths.listDrafts(page, size);
    }

    @PostMapping("/admin/learning-paths")
    ResponseEntity<LearningPathViews.Draft> create(
            @Valid @RequestBody LearningPathViews.Create input) {
        var draft = learningPaths.create(input);
        return ResponseEntity.created(
                        URI.create("/api/v1/admin/learning-paths/" + draft.id() + "/draft"))
                .body(draft);
    }

    @GetMapping("/admin/learning-paths/{id}/draft")
    LearningPathViews.Draft draft(@PathVariable @Positive long id) {
        return learningPaths.readDraft(id);
    }

    @PutMapping("/admin/learning-paths/{id}/draft")
    LearningPathViews.Draft save(
            @PathVariable @Positive long id, @Valid @RequestBody LearningPathViews.Save input) {
        return learningPaths.save(id, input);
    }

    @PostMapping("/admin/learning-paths/{id}/publication")
    LearningPathViews.Path publish(
            @PathVariable @Positive long id, @Valid @RequestBody LearningPathViews.Revision input) {
        return learningPaths.publish(id, input.revision());
    }

    @GetMapping("/me/learning-paths/resume")
    java.util.List<LearningPathViews.Resume> resume() {
        return learningPaths.resume();
    }

    @PutMapping("/me/learning-paths/{id}/nodes/{node}")
    LearningPathViews.Progress mark(
            @PathVariable @Positive long id,
            @PathVariable String node,
            @Valid @RequestBody LearningPathViews.Mark input) {
        return learningPaths.mark(id, node, input);
    }

    @GetMapping("/me/learning-paths/{id}/progress")
    LearningPathViews.Progress progress(@PathVariable @Positive long id) {
        return learningPaths.progress(id);
    }

    @GetMapping("/me/learning-paths/{id}/placement-attempts")
    LearningPathViews.Page<LearningPathViews.PlacementAttempt> attempts(
            @PathVariable @Positive long id,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(50) int size) {
        return learningPaths.attempts(id, page, size);
    }

    @PostMapping("/me/learning-paths/{id}/placement-attempts")
    ResponseEntity<LearningPathViews.PlacementAttempt> submitPlacement(
            @PathVariable @Positive long id, @Valid @RequestBody LearningPathViews.Submit input) {
        var attempt = learningPaths.submitPlacement(id, input);
        var location =
                URI.create(
                        "/api/v1/me/learning-paths/" + id + "/placement-attempts/" + attempt.id());
        return ResponseEntity.created(location).body(attempt);
    }

    @GetMapping("/me/learning-paths/{id}/placement-attempts/{attemptId}")
    LearningPathViews.PlacementAttempt attempt(
            @PathVariable @Positive long id, @PathVariable @Positive long attemptId) {
        return learningPaths.attempt(id, attemptId);
    }
}
