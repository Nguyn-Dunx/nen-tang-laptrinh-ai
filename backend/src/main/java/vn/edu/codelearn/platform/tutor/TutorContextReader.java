package vn.edu.codelearn.platform.tutor;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.codelearn.platform.common.ApiException;
import vn.edu.codelearn.platform.content.PublishedCatalog;
import vn.edu.codelearn.platform.learning.PlacementContext;
import vn.edu.codelearn.platform.sandbox.ExerciseCatalog;
import vn.edu.codelearn.platform.submission.GradingHistory;

@Component
class TutorContextReader {

    private final PublishedCatalog courses;
    private final ExerciseCatalog exercises;
    private final GradingHistory history;
    private final TutorConfigService configs;
    private final PlacementContext placements;

    TutorContextReader(
            PublishedCatalog courses,
            ExerciseCatalog exercises,
            GradingHistory history,
            TutorConfigService configs,
            PlacementContext placements) {
        this.placements = placements;
        this.courses = courses;
        this.exercises = exercises;
        this.history = history;
        this.configs = configs;
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    Context read(long userId, TutorViews.Request request) {
        var lesson =
                courses.findLessonSource(request.courseSlug(), request.lessonSlug())
                        .orElseThrow(
                                () -> new ApiException(HttpStatus.NOT_FOUND, "LESSON_NOT_FOUND"));
        String lessonTitle = TutorText.redact(lesson.title());
        String lessonExcerpt = TutorText.excerpt(lesson.bodyMarkdown());
        String level = placements.latestLevel(userId, request.courseSlug()).orElse(null);
        if (request.exerciseId() == null) {
            return new Context(lessonTitle, lessonExcerpt, level, null, null, 1);
        }
        var exercise =
                exercises
                        .findPromptExercise(lesson.id(), request.exerciseId())
                        .orElseThrow(
                                () -> new ApiException(HttpStatus.NOT_FOUND, "EXERCISE_NOT_FOUND"));
        var grading = history.summarize(userId, request.exerciseId());
        var thresholds = configs.resolve();
        return new Context(
                lessonTitle,
                lessonExcerpt,
                level,
                new ExerciseCatalog.PromptExercise(
                        TutorText.redact(exercise.title()),
                        exercise.language(),
                        TutorText.redact(exercise.statement())),
                grading.latestVerdict(),
                hintLevel(
                        grading.unsuccessfulAttempts(),
                        thresholds.tier2Threshold(),
                        thresholds.tier3Threshold()));
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    ExerciseCatalog.ReferenceSolution solution(long userId, long exerciseId) {
        var solution =
                exercises
                        .findReferenceSolution(exerciseId)
                        .orElseThrow(
                                () -> new ApiException(HttpStatus.NOT_FOUND, "SOLUTION_NOT_FOUND"));
        var grading = history.summarize(userId, exerciseId);
        int unlockThreshold = configs.resolve().solutionUnlockThreshold();
        if (!grading.accepted() && grading.unsuccessfulAttempts() < unlockThreshold) {
            throw new ApiException(HttpStatus.LOCKED, "SOLUTION_LOCKED");
        }
        return solution;
    }

    private int hintLevel(long unsuccessfulAttempts, int tier2Threshold, int tier3Threshold) {
        if (unsuccessfulAttempts >= tier3Threshold) {
            return 3;
        }
        return unsuccessfulAttempts >= tier2Threshold ? 2 : 1;
    }

    record Context(
            String lessonTitle,
            String lessonExcerpt,
            String placementLevel,
            ExerciseCatalog.PromptExercise exercise,
            String latestVerdict,
            int hintLevel) {}
}
