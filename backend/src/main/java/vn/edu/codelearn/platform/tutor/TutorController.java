package vn.edu.codelearn.platform.tutor;

import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
class TutorController {

    private final TutorService tutor;

    TutorController(TutorService tutor) {
        this.tutor = tutor;
    }

    @PostMapping("/api/v1/tutor/hints")
    TutorViews.Hint hint(@Valid @RequestBody TutorViews.Request request) {
        return tutor.hint(request);
    }
}
