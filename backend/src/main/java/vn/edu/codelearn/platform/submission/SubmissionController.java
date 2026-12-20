package vn.edu.codelearn.platform.submission;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import java.net.URI;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@RestController
class SubmissionController {

    private final SubmissionService submissions;
    private final SubmissionEventStream events;

    SubmissionController(SubmissionService submissions, SubmissionEventStream events) {
        this.submissions = submissions;
        this.events = events;
    }

    @PostMapping("/api/v1/exercises/{exerciseId}/submissions")
    ResponseEntity<SubmissionViews.Receipt> submit(
            @PathVariable long exerciseId,
            @Valid @RequestBody SubmissionViews.CreateSubmission request) {
        var receipt = submissions.submit(exerciseId, request);
        return ResponseEntity.accepted()
                .header(
                        HttpHeaders.LOCATION,
                        URI.create("/api/v1/submissions/" + receipt.submissionId()).toString())
                .body(receipt);
    }

    @GetMapping("/api/v1/submissions/quota")
    ResponseEntity<SubmissionViews.Quota> quota() {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(submissions.quota());
    }

    @GetMapping("/api/v1/submissions/{submissionId}")
    SubmissionViews.View get(@PathVariable long submissionId) {
        return submissions.get(submissionId);
    }

    @GetMapping(
            value = "/api/v1/submissions/{submissionId}/events",
            produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    ResponseEntity<SseEmitter> events(@PathVariable @Positive long submissionId)
            throws java.io.IOException {
        return ResponseEntity.ok()
                .header(HttpHeaders.CACHE_CONTROL, "no-store, no-transform")
                .header("X-Accel-Buffering", "no")
                .body(events.open(submissionId));
    }

    @GetMapping("/api/v1/submissions/{submissionId}/detail")
    SubmissionViews.Detail detail(@PathVariable long submissionId) {
        return submissions.getDetail(submissionId);
    }

    @GetMapping("/api/v1/exercises/{exerciseId}/submissions")
    SubmissionViews.Page history(
            @PathVariable long exerciseId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return submissions.history(exerciseId, page, size);
    }
}
