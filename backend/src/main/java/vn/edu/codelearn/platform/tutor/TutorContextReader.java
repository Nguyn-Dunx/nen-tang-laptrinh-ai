package vn.edu.codelearn.platform.tutor;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.codelearn.platform.common.ApiException;
import vn.edu.codelearn.platform.content.PublishedCatalog;
import vn.edu.codelearn.platform.sandbox.ExerciseCatalog;
import vn.edu.codelearn.platform.submission.GradingHistory;

@Component
class TutorContextReader {

    private final PublishedCatalog courses;
    private final ExerciseCatalog exercises;
    private final GradingHistory history;

    TutorContextReader(
            PublishedCatalog courses, ExerciseCatalog exercises, GradingHistory history) {
        this.courses = courses;
        this.exercises = exercises;
        this.history = history;
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    Context read(long userId, TutorViews.Request request) {
        var lesson =
                courses.findLessonSource(request.courseSlug(), request.lessonSlug())
                        .orElseThrow(
                                () -> new ApiException(HttpStatus.NOT_FOUND, "LESSON_NOT_FOUND"));
        String lessonTitle = TutorText.redact(lesson.title());
        String lessonExcerpt = TutorText.excerpt(lesson.bodyMarkdown());
        if (request.exerciseId() == null) {
            return new Context(lessonTitle, lessonExcerpt, null, null, 1);
        }
        var exercise =
                exercises
                        .findPromptExercise(lesson.id(), request.exerciseId())
                        .orElseThrow(
                                () -> new ApiException(HttpStatus.NOT_FOUND, "EXERCISE_NOT_FOUND"));
        var grading = history.summarize(userId, request.exerciseId());
        return new Context(
                lessonTitle,
                lessonExcerpt,
                new ExerciseCatalog.PromptExercise(
                        TutorText.redact(exercise.title()),
                        exercise.language(),
                        TutorText.redact(exercise.statement())),
                grading.latestVerdict(),
                hintLevel(grading.unsuccessfulAttempts()));
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    ExerciseCatalog.ReferenceSolution solution(long userId, long exerciseId) {
        var solution =
                exercises
                        .findReferenceSolution(exerciseId)
                        .orElseThrow(
                                () -> new ApiException(HttpStatus.NOT_FOUND, "SOLUTION_NOT_FOUND"));
        var grading = history.summarize(userId, exerciseId);
        if (!grading.accepted() && grading.unsuccessfulAttempts() < 6) {
            throw new ApiException(HttpStatus.LOCKED, "SOLUTION_LOCKED");
        }
        return solution;
    }

    private int hintLevel(long unsuccessfulAttempts) {
        if (unsuccessfulAttempts >= 4) {
            return 3;
        }
        return unsuccessfulAttempts >= 2 ? 2 : 1;
    }

    record Context(
            String lessonTitle,
            String lessonExcerpt,
            ExerciseCatalog.PromptExercise exercise,
            String latestVerdict,
            int hintLevel) {}
}
