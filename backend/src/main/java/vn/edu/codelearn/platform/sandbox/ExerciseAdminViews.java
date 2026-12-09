package vn.edu.codelearn.platform.sandbox;

import java.util.List;

final class ExerciseAdminViews {

    static final String SLUG = "[a-z0-9]+(?:-[a-z0-9]+)*";

    private ExerciseAdminViews() {}

    record AdminExerciseItem(
            long id,
            String title,
            String language,
            String difficulty,
            String courseSlug,
            String courseTitle,
            String lessonSlug,
            String lessonTitle,
            boolean published) {}

    record AdminExercisePage(
            List<AdminExerciseItem> items, int page, int size, long totalElements) {}
}
