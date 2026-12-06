package vn.edu.codelearn.platform.learning;

import jakarta.validation.constraints.NotNull;
import java.time.OffsetDateTime;
import java.util.List;

final class LearningViews {

    private LearningViews() {}

    enum Status {
        NOT_STARTED,
        IN_PROGRESS,
        COMPLETED
    }

    enum UpdateStatus {
        IN_PROGRESS,
        COMPLETED
    }

    record Update(@NotNull UpdateStatus status) {}

    record LessonProgress(
            String lessonSlug,
            Status status,
            OffsetDateTime lastViewedAt,
            OffsetDateTime completedAt) {

        static LessonProgress viewed(String slug, OffsetDateTime viewed, OffsetDateTime completed) {
            return new LessonProgress(
                    slug,
                    completed == null ? Status.IN_PROGRESS : Status.COMPLETED,
                    viewed,
                    completed);
        }

        static LessonProgress unstarted(String slug) {
            return new LessonProgress(slug, Status.NOT_STARTED, null, null);
        }
    }

    record CourseProgress(
            String courseSlug,
            int completedLessons,
            int totalLessons,
            int percent,
            List<LessonProgress> lessons) {}

    record ContinueItem(String courseSlug, String lessonSlug, String title) {}

    record ContinueLearning(ContinueItem item) {}

    record RoadmapNode(String id, String lessonSlug, String title, int position) {}

    record RoadmapEdge(String from, String to) {}

    record Roadmap(
            String courseSlug, String title, List<RoadmapNode> nodes, List<RoadmapEdge> edges) {}
}
