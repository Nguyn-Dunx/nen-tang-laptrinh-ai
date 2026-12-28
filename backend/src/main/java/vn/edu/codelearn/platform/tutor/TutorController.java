package vn.edu.codelearn.platform.tutor;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import vn.edu.codelearn.platform.identity.CurrentUser;
import vn.edu.codelearn.platform.sandbox.ExerciseCatalog;

@RestController
class TutorController {

    private final TutorService tutor;
    private final TutorContextReader context;
    private final CurrentUser currentUser;

    TutorController(TutorService tutor, TutorContextReader context, CurrentUser currentUser) {
        this.tutor = tutor;
        this.context = context;
        this.currentUser = currentUser;
    }

    record Availability(boolean submissionsEnabled, boolean tutorConfigured) {}

    @GetMapping("/api/v1/me/learning/availability")
    Availability availability(
            @Value("${app.sandbox.submissions-enabled}") boolean submissionsEnabled) {
        return new Availability(submissionsEnabled, tutor.available());
    }

    @PostMapping("/api/v1/tutor/hints")
    TutorViews.Hint hint(@Valid @RequestBody TutorViews.Request request) {
        return tutor.hint(request);
    }

    @PostMapping(value = "/api/v1/tutor/hints", headers = "X-Tutor-Stream=1")
    void stream(
            @Valid @RequestBody TutorViews.Request request,
            jakarta.servlet.http.HttpServletResponse response) {
        var output = new TutorStream(response);
        try {
            var hint = tutor.hint(request, output::delta);
            output.send(java.util.Map.of("result", hint));
        } catch (vn.edu.codelearn.platform.common.ApiException failure) {
            if (!response.isCommitted()) throw failure;
            output.send(java.util.Map.of("error", "TUTOR_PROVIDER_UNAVAILABLE"));
        }
    }

    @PutMapping("/api/v1/tutor/interactions/{interactionId}/feedback")
    TutorViews.FeedbackResponse feedback(
            @PathVariable @Positive long interactionId,
            @Valid @RequestBody TutorViews.FeedbackRequest request) {
        return tutor.submitFeedback(interactionId, request);
    }

    @GetMapping("/api/v1/exercises/{exerciseId}/solution")
    ExerciseCatalog.ReferenceSolution solution(@PathVariable @Positive long exerciseId) {
        return context.solution(currentUser.id(), exerciseId);
    }
}
