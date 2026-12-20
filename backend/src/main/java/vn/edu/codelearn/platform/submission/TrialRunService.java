package vn.edu.codelearn.platform.submission;

import java.nio.charset.StandardCharsets;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import vn.edu.codelearn.platform.common.ApiException;
import vn.edu.codelearn.platform.identity.CurrentUser;
import vn.edu.codelearn.platform.sandbox.SandboxLimitRepository;

@Service
class TrialRunService {

    private static final Logger LOG = LoggerFactory.getLogger(TrialRunService.class);
    private static final String LANGUAGE = "python";

    private final CurrentUser currentUser;
    private final TrialRunRepository trialRuns;
    private final SandboxLimitRepository limits;
    private final TrialRunQueue queue;
    private final TrialRunRateLimiter rateLimiter;
    private final boolean acceptingSubmissions;

    TrialRunService(
            CurrentUser currentUser,
            TrialRunRepository trialRuns,
            SandboxLimitRepository limits,
            TrialRunQueue queue,
            TrialRunRateLimiter rateLimiter,
            @Value("${app.sandbox.submissions-enabled}") boolean acceptingSubmissions) {
        this.currentUser = currentUser;
        this.trialRuns = trialRuns;
        this.limits = limits;
        this.queue = queue;
        this.rateLimiter = rateLimiter;
        this.acceptingSubmissions = acceptingSubmissions;
    }

    @Transactional
    TrialRunViews.Receipt create(long exerciseId, SubmissionViews.CreateSubmission request) {
        long userId = currentUser.idForRestrictedAction();
        validateRequest(exerciseId, request);

        checkRateLimit(userId);

        trialRuns.lockAccountForTrialRuns(userId);
        if (trialRuns.countPendingForUser(userId) >= limits.get("trial_max_pending_per_user")) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "TOO_MANY_PENDING_TRIALS");
        }

        var receipt =
                trialRuns.insert(userId, exerciseId, request.language(), request.sourceCode());
        TransactionSynchronizationManager.registerSynchronization(
                new TransactionSynchronization() {
                    @Override
                    public void afterCommit() {
                        try {
                            queue.enqueue(receipt.trialRunId());
                        } catch (DataAccessException exception) {
                            LOG.error(
                                    "Trial run {} remains queued for worker recovery",
                                    receipt.trialRunId(),
                                    exception);
                        }
                    }
                });
        return receipt;
    }

    @Transactional(readOnly = true)
    TrialRunViews.View get(long trialRunId) {
        long userId = currentUser.id();
        var row =
                trialRuns
                        .findForUser(trialRunId, userId)
                        .orElseThrow(
                                () ->
                                        new ApiException(
                                                HttpStatus.NOT_FOUND, "TRIAL_RUN_NOT_FOUND"));
        var tests = trialRuns.findTestResults(row.trialRunId());
        int maxTests = Math.toIntExact(limits.get("trial_max_tests"));
        int testCount = Math.min(trialRuns.countPublicTests(row.exerciseId()), maxTests);
        return new TrialRunViews.View(
                row.trialRunId(), row.status(), tests, row.errorMessage(), testCount);
    }

    private void validateRequest(long exerciseId, SubmissionViews.CreateSubmission request) {
        if (!acceptingSubmissions) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "GRADER_UNAVAILABLE");
        }
        if (!trialRuns.publishedExerciseExists(exerciseId)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "EXERCISE_NOT_FOUND");
        }
        if (!LANGUAGE.equals(request.language())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "LANGUAGE_NOT_SUPPORTED");
        }
        long maxCodeBytes = limits.get("code_size_max_bytes");
        if (request.sourceCode().getBytes(StandardCharsets.UTF_8).length > maxCodeBytes) {
            throw new ApiException(HttpStatus.PAYLOAD_TOO_LARGE, "SOURCE_CODE_TOO_LARGE");
        }
        if (trialRuns.countPublicTests(exerciseId) == 0) {
            throw new ApiException(HttpStatus.CONFLICT, "NO_PUBLIC_TESTS");
        }
    }

    private void checkRateLimit(long userId) {
        try {
            queue.checkConnection();
            if (!rateLimiter.allow(
                    userId,
                    limits.get("trial_rate_max"),
                    limits.get("trial_rate_window_seconds"))) {
                throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "TRIAL_RATE_LIMITED");
            }
        } catch (DataAccessException exception) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "GRADER_UNAVAILABLE");
        }
    }
}
