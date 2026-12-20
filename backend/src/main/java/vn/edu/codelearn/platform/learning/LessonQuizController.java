package vn.edu.codelearn.platform.learning;

import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/me/learning/courses/{courseSlug}/lessons/{lessonSlug}/quiz")
class LessonQuizController {
    private final LessonQuizService service;

    LessonQuizController(LessonQuizService service) {
        this.service = service;
    }

    @GetMapping
    LessonQuizService.View read(@PathVariable String courseSlug, @PathVariable String lessonSlug) {
        return service.read(courseSlug, lessonSlug);
    }

    @PostMapping
    LessonQuizService.View submit(
            @PathVariable String courseSlug,
            @PathVariable String lessonSlug,
            @Valid @RequestBody LessonQuizService.Attempt attempt) {
        return service.submit(courseSlug, lessonSlug, attempt);
    }
}
