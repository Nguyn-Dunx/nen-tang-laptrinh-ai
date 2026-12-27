package vn.edu.codelearn.platform.learning;

import java.security.Principal;
import java.util.List;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.codelearn.platform.identity.CurrentUser;

@RestController
class PracticeController {
    private final CurrentUser user;
    private final PracticeQuery practice;

    PracticeController(CurrentUser user, PracticeQuery practice) {
        this.user = user;
        this.practice = practice;
    }

    @GetMapping("/api/v1/courses/{courseSlug}/practice")
    ResponseEntity<List<PracticeQuery.Item>> list(
            @PathVariable String courseSlug, Principal session) {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(practice.list(courseSlug, session == null ? null : user.id()));
    }
}
