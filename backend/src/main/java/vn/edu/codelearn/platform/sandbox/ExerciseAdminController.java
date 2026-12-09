package vn.edu.codelearn.platform.sandbox;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.codelearn.platform.sandbox.ExerciseAdminViews.AdminExercisePage;

@RestController
@RequestMapping("/api/v1/admin/exercises")
class ExerciseAdminController {

    private final ExerciseAdminService exercises;

    ExerciseAdminController(ExerciseAdminService exercises) {
        this.exercises = exercises;
    }

    @GetMapping
    AdminExercisePage list(
            @RequestParam(required = false)
                    @Size(max = 100)
                    @Pattern(regexp = ExerciseAdminViews.SLUG)
                    String courseSlug,
            @RequestParam(required = false)
                    @Size(max = 100)
                    @Pattern(regexp = ExerciseAdminViews.SLUG)
                    String lessonSlug,
            @RequestParam(required = false) @Size(max = 200) String query,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(50) int size) {
        return exercises.list(courseSlug, lessonSlug, query, page, size);
    }
}
