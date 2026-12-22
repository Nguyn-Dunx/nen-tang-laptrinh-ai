package vn.edu.codelearn.platform.learning;

import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.codelearn.platform.common.ApiException;
import vn.edu.codelearn.platform.content.PublishedCatalog;
import vn.edu.codelearn.platform.identity.CurrentUser;

@Service
class LearningService {

    private final CurrentUser currentUser;
    private final PublishedCatalog catalog;
    private final LearningRepository progress;
    private final WeeklyGoalRepository goals;
    private final AchievementService achievements;

    LearningService(
            CurrentUser currentUser,
            PublishedCatalog catalog,
            LearningRepository progress,
            WeeklyGoalRepository goals,
            AchievementService achievements) {
        this.currentUser = currentUser;
        this.catalog = catalog;
        this.progress = progress;
        this.goals = goals;
        this.achievements = achievements;
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    LearningViews.CourseProgress getCourseProgress(String courseSlug) {
        long userId = currentUser.id();
        var course = catalog.getCourse(courseSlug);
        var recorded =
                progress.findCourseProgress(userId, courseSlug).stream()
                        .collect(
                                Collectors.toMap(
                                        LearningViews.LessonProgress::lessonSlug,
                                        Function.identity()));
        var lessons =
                course.lessons().stream()
                        .map(
                                lesson ->
                                        recorded.getOrDefault(
                                                lesson.slug(),
                                                LearningViews.LessonProgress.unstarted(
                                                        lesson.slug())))
                        .toList();
        int completed =
                (int)
                        lessons.stream()
                                .filter(lesson -> lesson.status() == LearningViews.Status.COMPLETED)
                                .count();
        int percent = lessons.isEmpty() ? 0 : (int) (completed * 100L / lessons.size());
        return new LearningViews.CourseProgress(
                courseSlug, completed, lessons.size(), percent, lessons);
    }

    @Transactional
    LearningViews.LessonProgress update(
            String courseSlug, String lessonSlug, LearningViews.Update input) {
        long userId = currentUser.id();
        boolean complete = input.status() == LearningViews.UpdateStatus.COMPLETED;
        int weeklyTarget = complete ? goals.lock(userId) : 0;
        var result =
                progress.recordView(userId, courseSlug, lessonSlug, complete)
                        .orElseThrow(
                                () -> new ApiException(HttpStatus.NOT_FOUND, "LESSON_NOT_FOUND"));
        if (complete) {
            achievements.recordCompletion(userId, courseSlug);
            if (weeklyTarget > 0) achievements.recordWeeklyGoal(userId, goals.read(userId));
        }
        return result;
    }

    @Transactional(readOnly = true)
    LearningViews.ContinueLearning getContinueLearning() {
        return new LearningViews.ContinueLearning(
                progress.findContinueItem(currentUser.id()).orElse(null));
    }

    LearningViews.Roadmap getRoadmap(String courseSlug) {
        var course = catalog.getCourse(courseSlug);
        var nodes =
                course.lessons().stream()
                        .map(
                                lesson ->
                                        new LearningViews.RoadmapNode(
                                                lesson.slug(),
                                                lesson.slug(),
                                                lesson.title(),
                                                lesson.position()))
                        .toList();
        var edges =
                IntStream.range(1, nodes.size())
                        .mapToObj(
                                index ->
                                        new LearningViews.RoadmapEdge(
                                                nodes.get(index - 1).id(), nodes.get(index).id()))
                        .toList();
        return new LearningViews.Roadmap(courseSlug, course.title(), nodes, edges);
    }
}
