package vn.edu.codelearn.platform.submission;

import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.codelearn.platform.common.ApiException;
import vn.edu.codelearn.platform.identity.CurrentUser;

@Service
class PracticeReviewService {

    private final CurrentUser currentUser;
    private final PracticeReviewRepository repository;

    PracticeReviewService(CurrentUser currentUser, PracticeReviewRepository repository) {
        this.currentUser = currentUser;
        this.repository = repository;
    }

    // A grade or a withdrawal between the two reads must not invalidate the last page.
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    Page get(int page, int size) {
        long userId = currentUser.id();
        if (page < 0 || size < 1 || size > 20) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR");
        }
        var totals = repository.totals(userId);
        long remaining = totals.needsReview();
        int current = (int) Math.min(page, Math.max(0, remaining - 1) / size);
        var items =
                remaining == 0
                        ? List.<Item>of()
                        : repository.items(userId, (long) current * size, size);
        return new Page(totals.solved(), remaining, current, size, items);
    }

    record Page(long solved, long needsReview, int page, int size, List<Item> items) {}

    record Item(
            long exerciseId,
            String title,
            String courseSlug,
            String lessonSlug,
            String lessonTitle,
            long attempts,
            String lastVerdict) {}
}
