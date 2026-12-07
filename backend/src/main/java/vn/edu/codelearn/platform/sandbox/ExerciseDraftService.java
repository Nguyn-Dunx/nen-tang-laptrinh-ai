package vn.edu.codelearn.platform.sandbox;

import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.codelearn.platform.common.ApiException;
import vn.edu.codelearn.platform.content.PublishedCatalog;
import vn.edu.codelearn.platform.identity.CurrentUser;
import vn.edu.codelearn.platform.sandbox.ExerciseDraftViews.Content;
import vn.edu.codelearn.platform.sandbox.ExerciseDraftViews.Draft;
import vn.edu.codelearn.platform.sandbox.ExerciseDraftViews.Page;
import vn.edu.codelearn.platform.sandbox.ExerciseDraftViews.Update;

@Service
class ExerciseDraftService {

    private final ExerciseDraftRepository drafts;
    private final PublishedCatalog catalog;
    private final CurrentUser currentUser;

    ExerciseDraftService(
            ExerciseDraftRepository drafts, PublishedCatalog catalog, CurrentUser currentUser) {
        this.drafts = drafts;
        this.catalog = catalog;
        this.currentUser = currentUser;
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    Page list(String course, String lesson, int page, int size) {
        admin();
        return drafts.list(lessonId(course, lesson), page, size);
    }

    @Transactional(readOnly = true)
    Draft get(String course, String lesson, long id) {
        admin();
        return draft(lessonId(course, lesson), id, false);
    }

    @Transactional
    Draft create(String course, String lesson, Content input) {
        long actor = admin();
        long lessonId = lessonId(course, lesson);
        return draft(lessonId, drafts.insert(lessonId, actor, input), false);
    }

    @Transactional
    Draft revise(String course, String lesson, long id, Update update) {
        admin();
        long lessonId = lessonId(course, lesson);
        var current = draft(lessonId, id, true);
        verifyRevision(current, update.revision());
        if (current.exerciseId() != null) {
            throw new ApiException(HttpStatus.CONFLICT, "EXERCISE_DRAFT_PUBLISHED");
        }
        drafts.revise(id, update.content());
        return draft(lessonId, id, false);
    }

    @Transactional
    Draft publish(String course, String lesson, long id, long revision) {
        long actor = admin();
        long lessonId = lessonId(course, lesson);
        var current = draft(lessonId, id, true);
        verifyRevision(current, revision);
        if (current.exerciseId() != null) {
            return current;
        }
        if (catalog.findLessonRef(course, lesson).isEmpty()) {
            throw new ApiException(HttpStatus.CONFLICT, "EXERCISE_LESSON_NOT_PUBLISHED");
        }
        if (current.content().testCases().isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "EXERCISE_TESTS_REQUIRED");
        }
        long exerciseId = drafts.materialize(lessonId, current.content());
        drafts.addCases(exerciseId, current.content());
        drafts.markPublished(id, exerciseId, actor);
        return draft(lessonId, id, false);
    }

    private long admin() {
        var actor = currentUser.actor();
        if (!actor.admin()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN");
        }
        return actor.id();
    }

    private long lessonId(String course, String lesson) {
        return drafts.lessonId(course, lesson)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "LESSON_NOT_FOUND"));
    }

    private Draft draft(long lesson, long id, boolean lock) {
        return drafts.find(lesson, id, lock)
                .orElseThrow(
                        () -> new ApiException(HttpStatus.NOT_FOUND, "EXERCISE_DRAFT_NOT_FOUND"));
    }

    private void verifyRevision(Draft draft, long revision) {
        if (draft.revision() != revision) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "DRAFT_REVISION_CONFLICT",
                    Map.of("currentRevision", draft.revision()));
        }
    }
}
