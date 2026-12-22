package vn.edu.codelearn.platform.submission;

import jakarta.validation.Valid;
import java.net.URI;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
class TrialRunController {

    private final TrialRunService trialRuns;

    TrialRunController(TrialRunService trialRuns) {
        this.trialRuns = trialRuns;
    }

    @PostMapping("/api/v1/exercises/{exerciseId}/trial-runs")
    ResponseEntity<TrialRunViews.Receipt> create(
            @PathVariable long exerciseId,
            @Valid @RequestBody SubmissionViews.CreateSubmission request) {
        var receipt = trialRuns.create(exerciseId, request);
        return ResponseEntity.accepted()
                .header(
                        HttpHeaders.LOCATION,
                        URI.create("/api/v1/trial-runs/" + receipt.trialRunId()).toString())
                .body(receipt);
    }

    @GetMapping("/api/v1/trial-runs/{trialRunId}")
    TrialRunViews.View get(@PathVariable long trialRunId) {
        return trialRuns.get(trialRunId);
    }
}
