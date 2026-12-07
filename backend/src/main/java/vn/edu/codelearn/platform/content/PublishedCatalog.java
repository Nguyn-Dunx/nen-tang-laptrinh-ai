package vn.edu.codelearn.platform.content;

import java.util.List;
import java.util.Optional;

public interface PublishedCatalog {

    Course getCourse(String slug);

    Optional<LessonRef> findLessonRef(String courseSlug, String lessonSlug);

    Optional<LessonSource> findLessonSource(String courseSlug, String lessonSlug);

    record Course(String slug, String title, String summary, List<LessonSummary> lessons) {}

    record LessonSummary(String slug, String title, int position) {}

    record LessonRef(long id, String title) {}

    record LessonSource(long id, String title, String bodyMarkdown) {}
}
