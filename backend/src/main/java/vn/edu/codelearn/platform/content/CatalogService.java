package vn.edu.codelearn.platform.content;

import java.util.List;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import vn.edu.codelearn.platform.sandbox.ExerciseCatalog;

@Service
class CatalogService implements PublishedCatalog {

    private final CatalogRepository catalog;
    private final ExerciseCatalog exercises;

    CatalogService(CatalogRepository catalog, ExerciseCatalog exercises) {
        this.catalog = catalog;
        this.exercises = exercises;
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    CatalogViews.CoursePage listCourses(int page, int size) {
        long offset = (long) page * size;
        return new CatalogViews.CoursePage(
                catalog.findPublishedCourses(size, offset),
                page,
                size,
                catalog.countPublishedCourses());
    }

    @Override
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public Course getCourse(String slug) {
        var course =
                catalog.findPublishedCourse(slug)
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        return new Course(
                course.slug(),
                course.title(),
                course.summary(),
                catalog.findPublishedLessons(slug));
    }

    @Override
    public Optional<LessonRef> findLessonRef(String courseSlug, String lessonSlug) {
        return catalog.findPublishedLessonRef(courseSlug, lessonSlug);
    }

    @Override
    public Optional<LessonSource> findLessonSource(String courseSlug, String lessonSlug) {
        return catalog.findPublishedLessonSource(courseSlug, lessonSlug);
    }

    CatalogViews.LessonDetail getLesson(String courseSlug, String lessonSlug) {
        return catalog.findPublishedLesson(courseSlug, lessonSlug)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    List<ExerciseCatalog.ExerciseSummary> listLessonExercises(
            String courseSlug, String lessonSlug) {
        var lesson =
                findLessonRef(courseSlug, lessonSlug)
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        return exercises.listForPublishedLesson(lesson.id());
    }
}
