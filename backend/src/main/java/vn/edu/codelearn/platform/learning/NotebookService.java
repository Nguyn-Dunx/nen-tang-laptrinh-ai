package vn.edu.codelearn.platform.learning;

import java.util.Objects;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.codelearn.platform.common.ApiException;
import vn.edu.codelearn.platform.identity.CurrentUser;
import vn.edu.codelearn.platform.learning.NotebookViews.Entry;

@Service
class NotebookService {
    private final CurrentUser currentUser;
    private final NotebookRepository repository;

    NotebookService(CurrentUser currentUser, NotebookRepository repository) {
        this.currentUser = currentUser;
        this.repository = repository;
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    NotebookViews.Page list(int page, int size) {
        if (page < 0 || size < 1 || size > 20) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR");
        }
        long userId = currentUser.id();
        long count = repository.count(userId);
        int actual = (int) Math.min(page, Math.max(0, count - 1) / size);
        return new NotebookViews.Page(
                repository.list(userId, (long) actual * size, size), actual, size, count);
    }

    @Transactional(readOnly = true)
    Entry read(String courseSlug, String lessonSlug) {
        return lookup(currentUser.id(), courseSlug, lessonSlug).entry();
    }

    @Transactional
    Entry save(String courseSlug, String lessonSlug, NotebookViews.Update update) {
        long userId = currentUser.id();
        // A login in another tab can rotate the cookie while an editor is still open.
        if (userId != update.expectedAccountId()) {
            throw new ApiException(HttpStatus.CONFLICT, "NOTEBOOK_ACCOUNT_CHANGED");
        }
        if (update.note().indexOf(0) >= 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR");
        }
        var target = lookup(userId, courseSlug, lessonSlug);
        Entry current = target.entry();
        String note = update.note().isBlank() ? "" : update.note();
        if (current.bookmarked() == update.bookmarked() && current.note().equals(note)) {
            return current;
        }
        if (!Objects.equals(current.revision(), update.revision())) {
            throw conflict();
        }
        if (!update.bookmarked() && note.isEmpty()) {
            if (!repository.delete(userId, target.lessonId(), current.revision())) {
                throw conflict();
            }
            return Entry.EMPTY;
        }
        Entry next = new Entry(update.bookmarked(), note, current.revision());
        return repository
                .write(userId, target.lessonId(), next)
                .orElseThrow(NotebookService::conflict);
    }

    private NotebookRepository.Target lookup(long userId, String courseSlug, String lessonSlug) {
        return repository
                .lookup(userId, courseSlug, lessonSlug)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "LESSON_NOT_FOUND"));
    }

    private static ApiException conflict() {
        return new ApiException(HttpStatus.CONFLICT, "NOTEBOOK_REVISION_CONFLICT");
    }
}
