package vn.edu.codelearn.platform.learning;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.time.LocalDate;
import java.util.List;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/me/learning/study")
class StudyController {
    record Goal(@Min(1) @Max(21) int lessons) {}

    record Review(
            String courseSlug,
            String lessonSlug,
            String title,
            int correct,
            int total,
            List<String> missed) {}

    record Practice(int exercises, int attempted, int solved) {}

    record Overview(
            int goal,
            LocalDate monday,
            int today,
            List<Integer> completed,
            List<Review> review,
            StudyActivity.Calendar activity,
            StudyPlan.Plan plan) {}

    private final StudyService service;

    StudyController(StudyService service) {
        this.service = service;
    }

    @GetMapping
    ResponseEntity<Overview> read() {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(service.read());
    }

    @PutMapping
    ResponseEntity<Overview> change(@Valid @RequestBody Goal goal) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(service.change(goal.lessons()));
    }

    @PutMapping("/plan")
    ResponseEntity<Overview> plan(@Valid @RequestBody StudyPlan.Preferences input) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(service.personalize(input));
    }

    @GetMapping("/practice")
    ResponseEntity<Practice> practice(
            @RequestParam String courseSlug, @RequestParam String lessonSlug) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(service.practice(courseSlug, lessonSlug));
    }
}
