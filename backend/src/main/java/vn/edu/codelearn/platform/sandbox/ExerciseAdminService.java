package vn.edu.codelearn.platform.sandbox;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.codelearn.platform.common.ApiException;
import vn.edu.codelearn.platform.identity.CurrentUser;
import vn.edu.codelearn.platform.sandbox.ExerciseAdminViews.AdminExercisePage;

@Service
class ExerciseAdminService {

    private final ExerciseAdminRepository exercises;
    private final CurrentUser currentUser;

    ExerciseAdminService(ExerciseAdminRepository exercises, CurrentUser currentUser) {
        this.exercises = exercises;
        this.currentUser = currentUser;
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    AdminExercisePage list(String courseSlug, String lessonSlug, String query, int page, int size) {
        if (!currentUser.actor().admin()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN");
        }
        return exercises.list(courseSlug, lessonSlug, query, page, size);
    }
}
