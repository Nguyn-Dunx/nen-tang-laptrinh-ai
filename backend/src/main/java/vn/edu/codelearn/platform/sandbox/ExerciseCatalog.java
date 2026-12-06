package vn.edu.codelearn.platform.sandbox;

import java.util.List;
import java.util.Optional;

public interface ExerciseCatalog {

    List<ExerciseSummary> listForPublishedLesson(long lessonId);

    Optional<PromptExercise> findPromptExercise(long lessonId, long exerciseId);

    record ExerciseSummary(long id, String title, String language) {}

    record PromptExercise(String title, String language, String statement) {}
}
