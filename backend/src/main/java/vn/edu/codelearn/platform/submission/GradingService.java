package vn.edu.codelearn.platform.submission;

import java.util.ArrayList;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;
import vn.edu.codelearn.platform.sandbox.SandboxClient;
import vn.edu.codelearn.platform.sandbox.SandboxExecutionException;
import vn.edu.codelearn.platform.sandbox.SandboxLimitRepository;
import vn.edu.codelearn.platform.sandbox.SandboxRequest;

@Service
@Profile("worker")
class GradingService {

    private final GradingRepository grading;
    private final TrialRunRepository trialRuns;
    private final SandboxClient sandbox;
    private final SandboxLimitRepository limits;
    private final long judge0RequestAllowanceSeconds;

    GradingService(
            GradingRepository grading,
            TrialRunRepository trialRuns,
            SandboxClient sandbox,
            SandboxLimitRepository limits,
            @Value("${sandbox.judge0.http-timeout-ms}") long httpTimeoutMs,
            @Value("${sandbox.judge0.poll-interval-ms}") long pollIntervalMs) {
        this.grading = grading;
        this.trialRuns = trialRuns;
        this.sandbox = sandbox;
        this.limits = limits;
        // Account for create, the last poll, polling sleep and time to persist the result.
        this.judge0RequestAllowanceSeconds =
                Math.ceilDiv(2 * httpTimeoutMs + pollIntervalMs, 1000) + 5;
    }

    SubmissionViews.GradeResult grade(SubmissionViews.WorkerSubmission submission) {
        var tests = grading.findTestCases(submission.exerciseId());
        if (tests.isEmpty()) {
            throw new SandboxExecutionException("Exercise has no test cases.");
        }
        var execution = readLimits();
        var results = new ArrayList<SubmissionViews.WorkerTestResult>();
        for (var test : tests) {
            var request = buildRequest(submission.sourceCode(), test.stdin(), execution);
            var result = gradeCase(submission, test, request, execution.leaseSeconds());
            results.add(result);
            if ("COMPILE_ERROR".equals(result.verdict())) {
                break;
            }
        }
        return GradingRules.aggregate(results, tests, submission.maxScore());
    }

    List<SubmissionViews.WorkerTestResult> runTrial(TrialRunViews.WorkerTrialRun trial) {
        if (!trialRuns.publishedExerciseExists(trial.exerciseId())) {
            throw new TrialRunUnavailableException("Exercise is no longer available.");
        }
        int maxTests = Math.toIntExact(limits.get("trial_max_tests"));
        var tests = trialRuns.findPublicTestCases(trial.exerciseId(), maxTests);
        if (tests.isEmpty()) {
            throw new TrialRunUnavailableException("Exercise has no public examples.");
        }
        var execution = readLimits();
        var results = new ArrayList<SubmissionViews.WorkerTestResult>();
        for (var test : tests) {
            var request = buildRequest(trial.sourceCode(), test.stdin(), execution);
            if (!trialRuns.extendLease(trial, execution.leaseSeconds())) {
                throw new SandboxExecutionException("Trial run attempt no longer owns the job.");
            }
            var result =
                    GradingRules.evaluate(test, sandbox.execute(request), request.memoryLimitKb());
            results.add(result);
            if ("COMPILE_ERROR".equals(result.verdict())) {
                break;
            }
        }
        return results;
    }

    private ExecutionLimits readLimits() {
        long cpuTimeLimit = limits.get("time_limit_ms");
        long wallTimeLimit = limits.get("wall_time_limit_ms");
        long cpuExtraTime = limits.get("cpu_extra_time_ms");
        long memoryLimit = limits.get("memory_limit_kb");
        long maxProcesses = limits.get("max_processes");
        long maxFileSize = limits.get("max_file_size_kb");
        long maxOutputBytes = limits.get("max_output_bytes");
        long pollTimeout = limits.get("poll_timeout_seconds");
        long leaseSeconds =
                Math.max(
                        limits.get("stuck_timeout_seconds"),
                        Math.addExact(pollTimeout, judge0RequestAllowanceSeconds));
        return new ExecutionLimits(
                cpuTimeLimit,
                wallTimeLimit,
                cpuExtraTime,
                memoryLimit,
                maxProcesses,
                maxFileSize,
                maxOutputBytes,
                pollTimeout,
                leaseSeconds);
    }

    private SandboxRequest buildRequest(
            String sourceCode, String stdin, ExecutionLimits execution) {
        return new SandboxRequest(
                sourceCode,
                stdin,
                execution.cpuTimeLimitMs(),
                execution.wallTimeLimitMs(),
                execution.cpuExtraTimeMs(),
                execution.memoryLimitKb(),
                execution.maxProcesses(),
                execution.maxFileSizeKb(),
                execution.maxOutputBytes(),
                execution.pollTimeoutSeconds());
    }

    private SubmissionViews.WorkerTestResult gradeCase(
            SubmissionViews.WorkerSubmission submission,
            SubmissionViews.WorkerTestCase test,
            SandboxRequest request,
            long leaseSeconds) {
        if (!grading.extendLease(submission, leaseSeconds)) {
            throw new SandboxExecutionException("Grading attempt no longer owns the submission.");
        }
        return GradingRules.evaluate(test, sandbox.execute(request), request.memoryLimitKb());
    }

    private record ExecutionLimits(
            long cpuTimeLimitMs,
            long wallTimeLimitMs,
            long cpuExtraTimeMs,
            long memoryLimitKb,
            long maxProcesses,
            long maxFileSizeKb,
            long maxOutputBytes,
            long pollTimeoutSeconds,
            long leaseSeconds) {}

    static final class TrialRunUnavailableException extends RuntimeException {
        TrialRunUnavailableException(String message) {
            super(message);
        }
    }
}
