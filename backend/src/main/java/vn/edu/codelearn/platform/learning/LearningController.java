package vn.edu.codelearn.platform.learning;

import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
class LearningController {

    private final LearningService learning;

    LearningController(LearningService learning) {
        this.learning = learning;
    }

    @GetMapping("/api/v1/me/learning/courses/{courseSlug}")
    LearningViews.CourseProgress courseProgress(@PathVariable String courseSlug) {
        return learning.getCourseProgress(courseSlug);
    }

    @PutMapping("/api/v1/me/learning/courses/{courseSlug}/lessons/{lessonSlug}")
    LearningViews.LessonProgress update(
            @PathVariable String courseSlug,
            @PathVariable String lessonSlug,
            @Valid @RequestBody LearningViews.Update input) {
        return learning.update(courseSlug, lessonSlug, input);
    }

    @GetMapping("/api/v1/me/learning/continue")
    LearningViews.ContinueLearning continueLearning() {
        return learning.getContinueLearning();
    }

    @GetMapping("/api/v1/roadmaps/{courseSlug}")
    LearningViews.Roadmap roadmap(@PathVariable String courseSlug) {
        return learning.getRoadmap(courseSlug);
    }
}
