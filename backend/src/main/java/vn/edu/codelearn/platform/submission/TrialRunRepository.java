package vn.edu.codelearn.platform.submission;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

@Repository
class TrialRunRepository {

    private final JdbcClient jdbc;

    TrialRunRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    boolean publishedExerciseExists(long exerciseId) {
        return jdbc.sql(
                                """
                SELECT count(*)
                FROM exercise
                JOIN published_lesson lesson ON lesson.id = exercise.lesson_id
                WHERE exercise.id = :exerciseId
                """)
                        .param("exerciseId", exerciseId)
                        .query(Long.class)
                        .single()
                > 0;
    }

    int countPublicTests(long exerciseId) {
        return jdbc.sql(
                        """
                SELECT count(*)
                FROM test_case
                WHERE exercise_id = :exerciseId AND is_public = true
                """)
                .param("exerciseId", exerciseId)
                .query(Integer.class)
                .single();
    }

    List<SubmissionViews.WorkerTestCase> findPublicTestCases(long exerciseId, int limit) {
        return jdbc.sql(
                        """
                SELECT id, position, stdin, expected_output, weight, is_public
                FROM test_case
                WHERE exercise_id = :exerciseId AND is_public = true
                ORDER BY position
                LIMIT :limit
                """)
                .param("exerciseId", exerciseId)
                .param("limit", limit)
                .query(
                        (row, index) ->
                                new SubmissionViews.WorkerTestCase(
                                        row.getLong("id"),
                                        row.getInt("position"),
                                        row.getString("stdin"),
                                        row.getString("expected_output"),
                                        row.getInt("weight"),
                                        row.getBoolean("is_public")))
                .list();
    }

    void lockAccountForTrialRuns(long userId) {
        jdbc.sql("SELECT id FROM account WHERE id = :userId FOR UPDATE")
                .param("userId", userId)
                .query(Long.class)
                .single();
    }

    int countPendingForUser(long userId) {
        return jdbc.sql(
                        """
                SELECT count(*)
                FROM trial_run
                WHERE user_id = :userId AND status IN ('QUEUED', 'RUNNING')
                """)
                .param("userId", userId)
                .query(Integer.class)
                .single();
    }

    TrialRunViews.Receipt insert(long userId, long exerciseId, String language, String sourceCode) {
        return jdbc.sql(
                        """
                INSERT INTO trial_run (user_id, exercise_id, language, source_code, status)
                VALUES (:userId, :exerciseId, :language, :sourceCode, 'QUEUED')
                RETURNING id, status
                """)
                .param("userId", userId)
                .param("exerciseId", exerciseId)
                .param("language", language)
                .param("sourceCode", sourceCode)
                .query(
                        (row, index) ->
                                new TrialRunViews.Receipt(
                                        row.getLong("id"), row.getString("status")))
                .single();
    }

    Optional<TrialRunViews.TrialRunRow> findForUser(long trialRunId, long userId) {
        return jdbc.sql(
                        """
                SELECT id, exercise_id, status, error_message
                FROM trial_run
                WHERE id = :trialRunId AND user_id = :userId
                """)
                .param("trialRunId", trialRunId)
                .param("userId", userId)
                .query(
                        (row, index) ->
                                new TrialRunViews.TrialRunRow(
                                        row.getLong("id"),
                                        row.getLong("exercise_id"),
                                        row.getString("status"),
                                        row.getString("error_message")))
                .optional();
    }

    List<TrialRunViews.TestResult> findTestResults(long trialRunId) {
        return jdbc.sql(
                        """
                SELECT tr.position, tr.passed, tr.verdict,
                       public_case.stdin, public_case.expected_output,
                       tr.actual_output, tr.time_ms
                FROM trial_run_test_result tr
                JOIN test_case_public public_case ON public_case.id = tr.test_case_id
                WHERE tr.trial_run_id = :trialRunId
                ORDER BY tr.position
                """)
                .param("trialRunId", trialRunId)
                .query(
                        (row, index) ->
                                new TrialRunViews.TestResult(
                                        row.getInt("position"),
                                        row.getBoolean("passed"),
                                        row.getString("verdict"),
                                        row.getString("stdin"),
                                        row.getString("expected_output"),
                                        row.getString("actual_output"),
                                        row.getObject("time_ms", Integer.class)))
                .list();
    }

    Optional<Long> nextQueuedTrialRunId() {
        return jdbc.sql(
                        """
                SELECT id
                FROM trial_run
                WHERE status = 'QUEUED'
                  AND (retry_after IS NULL OR retry_after <= CURRENT_TIMESTAMP)
                ORDER BY created_at, id
                LIMIT 1
                """)
                .query(Long.class)
                .optional();
    }

    @Transactional
    Optional<TrialRunViews.WorkerTrialRun> claim(long trialRunId) {
        int updated =
                jdbc.sql(
                                """
                        UPDATE trial_run
                        SET status = 'RUNNING', attempt_count = attempt_count + 1,
                            lease_expires_at = NULL,
                            status_updated_at = CURRENT_TIMESTAMP
                        WHERE id = :id AND status = 'QUEUED'
                          AND (retry_after IS NULL OR retry_after <= CURRENT_TIMESTAMP)
                        """)
                        .param("id", trialRunId)
                        .update();
        return updated == 1 ? findWorkerTrialRun(trialRunId) : Optional.empty();
    }

    boolean extendLease(TrialRunViews.WorkerTrialRun trial, long seconds) {
        return jdbc.sql(
                                """
                UPDATE trial_run
                SET lease_expires_at = CURRENT_TIMESTAMP + make_interval(secs => :seconds)
                WHERE id = :id AND status = 'RUNNING' AND attempt_count = :attempt
                """)
                        .param("id", trial.id())
                        .param("attempt", trial.attempt())
                        .param("seconds", seconds)
                        .update()
                == 1;
    }

    @Transactional
    boolean complete(
            TrialRunViews.WorkerTrialRun trial, List<SubmissionViews.WorkerTestResult> results) {
        int updated =
                jdbc.sql(
                                """
                        UPDATE trial_run
                        SET status = 'DONE', error_message = NULL,
                            finished_at = CURRENT_TIMESTAMP,
                            status_updated_at = CURRENT_TIMESTAMP,
                            retry_after = NULL,
                            lease_expires_at = NULL
                        WHERE id = :id AND status = 'RUNNING' AND attempt_count = :attempt
                        """)
                        .param("id", trial.id())
                        .param("attempt", trial.attempt())
                        .update();
        if (updated != 1) {
            return false;
        }
        insertResults(trial.id(), results);
        return true;
    }

    @Transactional
    boolean failImmediately(TrialRunViews.WorkerTrialRun trial, String message) {
        return jdbc.sql(
                                """
                        UPDATE trial_run
                        SET status = 'FAILED', status_updated_at = CURRENT_TIMESTAMP,
                            lease_expires_at = NULL, retry_after = NULL,
                            finished_at = CURRENT_TIMESTAMP,
                            error_message = :message
                        WHERE id = :id AND status = 'RUNNING' AND attempt_count = :attempt
                        """)
                        .param("id", trial.id())
                        .param("attempt", trial.attempt())
                        .param("message", message)
                        .update()
                == 1;
    }

    @Transactional
    boolean retryOrFail(TrialRunViews.WorkerTrialRun trial, long maxAttempts, long delaySeconds) {
        String status = trial.attempt() < maxAttempts ? "QUEUED" : "FAILED";
        int updated =
                jdbc.sql(
                                """
                        UPDATE trial_run
                        SET status = :status, status_updated_at = CURRENT_TIMESTAMP,
                            lease_expires_at = NULL,
                            retry_after = CASE WHEN :status = 'QUEUED'
                                THEN CURRENT_TIMESTAMP + make_interval(secs => :delay)
                                ELSE NULL END,
                            finished_at = CASE WHEN :status = 'FAILED'
                                THEN CURRENT_TIMESTAMP ELSE NULL END,
                            error_message = CASE WHEN :status = 'FAILED'
                                THEN 'Grader is unavailable. Please try again.' ELSE NULL END
                        WHERE id = :id AND status = 'RUNNING' AND attempt_count = :attempt
                        """)
                        .param("status", status)
                        .param("delay", delaySeconds)
                        .param("id", trial.id())
                        .param("attempt", trial.attempt())
                        .update();
        return updated == 1 && status.equals("QUEUED");
    }

    List<TrialRunViews.StuckTrialRun> findStuck(long thresholdSeconds, int batchSize) {
        return jdbc.sql(
                        """
                SELECT id, status, attempt_count, status_updated_at
                FROM trial_run
                WHERE status IN ('QUEUED', 'RUNNING')
                  AND COALESCE(lease_expires_at,
                      status_updated_at + make_interval(secs => :threshold)) < CURRENT_TIMESTAMP
                  AND (status = 'RUNNING' OR retry_after IS NULL OR retry_after <= CURRENT_TIMESTAMP)
                ORDER BY status_updated_at
                LIMIT :batchSize
                """)
                .param("threshold", thresholdSeconds)
                .param("batchSize", batchSize)
                .query(
                        (row, index) ->
                                new TrialRunViews.StuckTrialRun(
                                        row.getLong("id"),
                                        row.getString("status"),
                                        row.getInt("attempt_count"),
                                        row.getObject("status_updated_at", OffsetDateTime.class)))
                .list();
    }

    @Transactional
    boolean recoverStuck(
            TrialRunViews.StuckTrialRun stuck,
            long thresholdSeconds,
            long maxAttempts,
            long retryDelaySeconds) {
        String status = stuck.attempt() >= maxAttempts ? "FAILED" : "QUEUED";
        int updated =
                jdbc.sql(
                                """
                        UPDATE trial_run
                        SET status = :nextStatus, status_updated_at = CURRENT_TIMESTAMP,
                            lease_expires_at = NULL,
                            retry_after = CASE WHEN :nextStatus = 'QUEUED'
                                THEN CURRENT_TIMESTAMP + make_interval(secs => :delay)
                                ELSE NULL END,
                            finished_at = CASE WHEN :nextStatus = 'FAILED'
                                THEN CURRENT_TIMESTAMP ELSE NULL END,
                            error_message = CASE WHEN :nextStatus = 'FAILED'
                                THEN 'Grader is unavailable. Please try again.' ELSE NULL END
                        WHERE id = :id AND status = :currentStatus
                          AND status_updated_at = :statusUpdatedAt
                          AND attempt_count = :attempt
                          AND COALESCE(lease_expires_at,
                              status_updated_at + make_interval(secs => :threshold)) < CURRENT_TIMESTAMP
                          AND (status = 'RUNNING' OR retry_after IS NULL OR retry_after <= CURRENT_TIMESTAMP)
                        """)
                        .param("nextStatus", status)
                        .param("delay", retryDelaySeconds)
                        .param("id", stuck.id())
                        .param("currentStatus", stuck.status())
                        .param("statusUpdatedAt", stuck.statusUpdatedAt())
                        .param("attempt", stuck.attempt())
                        .param("threshold", thresholdSeconds)
                        .update();
        return updated == 1 && status.equals("QUEUED");
    }

    int deleteExpired(long retentionHours) {
        return jdbc.sql(
                        """
                DELETE FROM trial_run
                WHERE created_at < CURRENT_TIMESTAMP - make_interval(hours => :hours)
                """)
                .param("hours", Math.toIntExact(retentionHours))
                .update();
    }

    private Optional<TrialRunViews.WorkerTrialRun> findWorkerTrialRun(long id) {
        return jdbc.sql(
                        """
                SELECT id, exercise_id, language, source_code, attempt_count
                FROM trial_run
                WHERE id = :id AND status = 'RUNNING'
                """)
                .param("id", id)
                .query(
                        (row, index) ->
                                new TrialRunViews.WorkerTrialRun(
                                        row.getLong("id"),
                                        row.getLong("exercise_id"),
                                        row.getString("language"),
                                        row.getString("source_code"),
                                        row.getInt("attempt_count")))
                .optional();
    }

    private void insertResults(long trialRunId, List<SubmissionViews.WorkerTestResult> results) {
        for (var result : results) {
            jdbc.sql(
                            """
                    INSERT INTO trial_run_test_result (
                        trial_run_id, test_case_id, position, passed, verdict, time_ms, memory_kb, actual_output
                    )
                    VALUES (
                        :trialRunId, :testCaseId, :position, :passed, :verdict, :timeMs, :memoryKb, :actualOutput
                    )
                    """)
                    .param("trialRunId", trialRunId)
                    .param("testCaseId", result.testCaseId())
                    .param("position", result.position())
                    .param("passed", result.passed())
                    .param("verdict", result.verdict())
                    .param("timeMs", result.timeMs())
                    .param("memoryKb", result.memoryKb())
                    .param("actualOutput", result.isPublic() ? result.actualOutput() : null)
                    .update();
        }
    }
}
