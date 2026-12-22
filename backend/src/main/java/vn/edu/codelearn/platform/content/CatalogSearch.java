package vn.edu.codelearn.platform.content;

import java.util.List;

final class CatalogSearch {
    private CatalogSearch() {}

    enum Type {
        COURSE,
        LESSON,
        EXERCISE
    }

    record Item(Type type, String title, String courseSlug, String lessonSlug, Long exerciseId) {}

    record Page(List<Item> items, int page, boolean hasMore) {}
}
