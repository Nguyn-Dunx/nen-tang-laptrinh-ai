package vn.edu.codelearn.platform.submission;

import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
class PracticeReviewController {

    private final PracticeReviewService review;

    PracticeReviewController(PracticeReviewService review) {
        this.review = review;
    }

    @GetMapping("/api/v1/me/learning/practice-review")
    ResponseEntity<PracticeReviewService.Page> get(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "3") int size) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(review.get(page, size));
    }
}
