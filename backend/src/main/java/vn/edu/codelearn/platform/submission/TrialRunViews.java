package vn.edu.codelearn.platform.submission;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.time.OffsetDateTime;
import java.util.List;

final class TrialRunViews {

    private TrialRunViews() {}

    record Receipt(@JsonProperty("trial_run_id") long trialRunId, String status) {}

    record TestResult(
            int position,
            boolean passed,
            String verdict,
            String stdin,
            @JsonProperty("expected_output") String expectedOutput,
            @JsonProperty("actual_output") String actualOutput,
            @JsonProperty("time_ms") Integer timeMs) {}

    record View(
            @JsonProperty("trial_run_id") long trialRunId,
            String status,
            List<TestResult> tests,
            @JsonProperty("error_message") String errorMessage,
            @JsonProperty("test_count") int testCount) {}

    record TrialRunRow(long trialRunId, long exerciseId, String status, String errorMessage) {}

    record WorkerTrialRun(
            long id, long exerciseId, String language, String sourceCode, int attempt) {}

    record StuckTrialRun(long id, String status, int attempt, OffsetDateTime statusUpdatedAt) {}
}
