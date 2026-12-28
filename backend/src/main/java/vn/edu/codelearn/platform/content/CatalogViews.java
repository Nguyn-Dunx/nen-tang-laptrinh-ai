package vn.edu.codelearn.platform.content;

import java.util.List;

final class CatalogViews {

    private CatalogViews() {}

    record CourseSummary(String slug, String title, String summary, String studyLevel) {}

    record CoursePage(List<CourseSummary> items, int page, int size, long totalElements) {}

    record LessonDetail(
            String courseSlug,
            String slug,
            String title,
            int position,
            String bodyMarkdown,
            String previousLessonSlug,
            String nextLessonSlug) {}
}
