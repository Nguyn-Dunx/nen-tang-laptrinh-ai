package vn.edu.codelearn.platform.submission;

import io.micrometer.core.instrument.MeterRegistry;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Profile;
import org.springframework.dao.DataAccessException;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import vn.edu.codelearn.platform.sandbox.SandboxConfigurationException;
import vn.edu.codelearn.platform.sandbox.SandboxExecutionException;
import vn.edu.codelearn.platform.sandbox.SandboxLimitRepository;

@Component
@Profile("worker")
class SubmissionWorker {

    private static final Logger LOG = LoggerFactory.getLogger(SubmissionWorker.class);
    private static final long TRIAL_MAX_ATTEMPTS = 2L;

    private final SubmissionQueue queue;
    private final TrialRunQueue trialQueue;
    private final GradingRepository grading;
    private final TrialRunRepository trialRuns;
    private final GradingService grader;
    private final SandboxLimitRepository limits;
    private final MeterRegistry metrics;

    SubmissionWorker(
            SubmissionQueue queue,
            TrialRunQueue trialQueue,
            GradingRepository grading,
            TrialRunRepository trialRuns,
            GradingService grader,
            SandboxLimitRepository limits,
            MeterRegistry metrics) {
        this.queue = queue;
        this.trialQueue = trialQueue;
        this.grading = grading;
        this.trialRuns = trialRuns;
        this.grader = grader;
        this.limits = limits;
        this.metrics = metrics;
    }

    @Scheduled(fixedDelayString = "${sandbox.worker.poll-interval-ms}")
    void processNext() {
        processNextTrialRun();
        processNextSubmission();
    }

    @Scheduled(fixedDelayString = "${sandbox.worker.recovery-interval-ms}")
    void recoverStuckSubmissions() {
        long threshold = limits.get("stuck_timeout_seconds");
        long maxAttempts = limits.get("max_attempts");
        long retryDelay = limits.get("retry_backoff_seconds");
        int batchSize = Math.toIntExact(limits.get("recovery_batch_size"));
        for (var stuck : grading.findStuck(threshold, batchSize)) {
            if (grading.recoverStuck(stuck, threshold, maxAttempts, retryDelay)) {
                enqueueForRecovery(stuck.id());
            }
        }
        for (var stuck : trialRuns.findStuck(threshold, batchSize)) {
            if (trialRuns.recoverStuck(stuck, threshold, TRIAL_MAX_ATTEMPTS, retryDelay)) {
                enqueueTrialForRecovery(stuck.id());
            }
        }
    }

    @Scheduled(fixedDelayString = "${sandbox.worker.cleanup-interval-ms:3600000}")
    void cleanupExpiredTrialRuns() {
        long retentionHours = limits.get("trial_retention_hours");
        int deleted = trialRuns.deleteExpired(retentionHours);
        if (deleted > 0) {
            LOG.info("Cleaned up {} expired trial runs older than {}h", deleted, retentionHours);
        }
    }

    private void processNextTrialRun() {
        Long trialRunId = dequeueTrialRun();
        if (trialRunId == null) {
            trialRunId = trialRuns.nextQueuedTrialRunId().orElse(null);
        }
        if (trialRunId == null) {
            return;
        }
        trialRuns.claim(trialRunId).ifPresent(this::runTrial);
    }

    private void processNextSubmission() {
        Long submissionId = dequeue();
        if (submissionId == null) {
            submissionId = grading.nextQueuedSubmissionId().orElse(null);
        }
        if (submissionId == null) {
            return;
        }
        grading.claim(submissionId).ifPresent(this::grade);
    }

    private Long dequeue() {
        try {
            return queue.dequeue();
        } catch (DataAccessException exception) {
            LOG.error("Redis queue unavailable; checking PostgreSQL for queued work", exception);
            return null;
        }
    }

    private Long dequeueTrialRun() {
        try {
            return trialQueue.dequeue();
        } catch (DataAccessException exception) {
            LOG.error(
                    "Redis trial queue unavailable; checking PostgreSQL for queued trial runs",
                    exception);
            return null;
        }
    }

    private void grade(SubmissionViews.WorkerSubmission submission) {
        try {
            var result = grader.grade(submission);
            if (grading.complete(submission, result)) {
                LOG.info(
                        "Submission {} completed with verdict {}",
                        submission.id(),
                        result.verdict());
            }
        } catch (SandboxExecutionException | SandboxConfigurationException exception) {
            retryOrFail(submission, exception);
        }
    }

    private void runTrial(TrialRunViews.WorkerTrialRun trial) {
        try {
            var results = grader.runTrial(trial);
            if (trialRuns.complete(trial, results)) {
                metrics.counter("trial_runs_total", "result", "done").increment();
                LOG.info("Trial run {} completed with {} test(s)", trial.id(), results.size());
            }
        } catch (GradingService.TrialRunUnavailableException exception) {
            LOG.warn("Trial run {} aborted: {}", trial.id(), exception.getMessage());
            if (trialRuns.failImmediately(trial, exception.getMessage())) {
                metrics.counter("trial_runs_total", "result", "failed").increment();
            }
        } catch (SandboxExecutionException | SandboxConfigurationException exception) {
            retryOrFailTrial(trial, exception);
        }
    }

    private void retryOrFail(
            SubmissionViews.WorkerSubmission submission, RuntimeException failure) {
        long maxAttempts = limits.get("max_attempts");
        long backoff = limits.get("retry_backoff_seconds");
        long delay = Math.multiplyExact(backoff, submission.attempt());
        LOG.warn(
                "Sandbox grading failed for submission {} on attempt {}: {}",
                submission.id(),
                submission.attempt(),
                failure.getMessage());
        if (grading.retryOrFail(submission, maxAttempts, delay)) {
            enqueueForRecovery(submission.id());
        }
    }

    private void retryOrFailTrial(TrialRunViews.WorkerTrialRun trial, RuntimeException failure) {
        long backoff = limits.get("retry_backoff_seconds");
        long delay = Math.multiplyExact(backoff, trial.attempt());
        LOG.warn(
                "Sandbox trial run failed for {} on attempt {}: {}",
                trial.id(),
                trial.attempt(),
                failure.getMessage());
        if (trialRuns.retryOrFail(trial, TRIAL_MAX_ATTEMPTS, delay)) {
            enqueueTrialForRecovery(trial.id());
        } else if (trial.attempt() >= TRIAL_MAX_ATTEMPTS) {
            metrics.counter("trial_runs_total", "result", "failed").increment();
        }
    }

    private void enqueueForRecovery(long submissionId) {
        try {
            queue.enqueue(submissionId);
        } catch (DataAccessException exception) {
            LOG.error(
                    "Submission {} remains queued for PostgreSQL recovery",
                    submissionId,
                    exception);
        }
    }

    private void enqueueTrialForRecovery(long trialRunId) {
        try {
            trialQueue.enqueue(trialRunId);
        } catch (DataAccessException exception) {
            LOG.error("Trial run {} remains queued for PostgreSQL recovery", trialRunId, exception);
        }
    }
}
