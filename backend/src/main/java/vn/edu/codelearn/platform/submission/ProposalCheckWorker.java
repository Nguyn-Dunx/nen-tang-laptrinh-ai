package vn.edu.codelearn.platform.submission;

import jakarta.annotation.PreDestroy;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import vn.edu.codelearn.platform.sandbox.ProposalChecks;
import vn.edu.codelearn.platform.sandbox.SandboxClient;
import vn.edu.codelearn.platform.sandbox.SandboxLimitRepository;
import vn.edu.codelearn.platform.sandbox.SandboxRequest;

@Component
@Profile("worker")
class ProposalCheckWorker {
    private static final Logger LOG = LoggerFactory.getLogger(ProposalCheckWorker.class);
    private final ProposalChecks checks;
    private final SandboxClient sandbox;
    private final SandboxLimitRepository limits;
    private final long allowance;
    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final AtomicBoolean busy = new AtomicBoolean();

    ProposalCheckWorker(
            ProposalChecks checks,
            SandboxClient sandbox,
            SandboxLimitRepository limits,
            @Value("${sandbox.judge0.http-timeout-ms}") long httpMs,
            @Value("${sandbox.judge0.poll-interval-ms}") long pollMs) {
        this.checks = checks;
        this.sandbox = sandbox;
        this.limits = limits;
        allowance = Math.ceilDiv(2 * httpMs + pollMs, 1000) + 5;
    }

    @Scheduled(fixedDelay = 1000)
    void poll() {
        if (!busy.compareAndSet(false, true)) return;
        executor.execute(
                () -> {
                    try {
                        long timeout = limits.get("poll_timeout_seconds");
                        checks.claim(timeout + allowance).ifPresent(job -> run(job, timeout));
                    } catch (RuntimeException e) {
                        LOG.warn(
                                "Proposal check temporarily unavailable ({})",
                                e.getClass().getSimpleName());
                    } finally {
                        busy.set(false);
                    }
                });
    }

    void run(ProposalChecks.Job job, long timeout) {
        String verdict;
        try {
            var request =
                    new SandboxRequest(
                            job.solution(),
                            job.stdin(),
                            limits.get("time_limit_ms"),
                            limits.get("wall_time_limit_ms"),
                            limits.get("cpu_extra_time_ms"),
                            limits.get("memory_limit_kb"),
                            limits.get("max_processes"),
                            limits.get("max_file_size_kb"),
                            limits.get("max_output_bytes"),
                            timeout);
            var test =
                    new SubmissionViews.WorkerTestCase(
                            job.id(), job.index() + 1, job.stdin(), job.expected(), 1, false);
            verdict =
                    GradingRules.evaluate(test, sandbox.execute(request), request.memoryLimitKb())
                            .verdict();
        } catch (RuntimeException e) {
            LOG.warn(
                    "Reference check failed for proposal {} ({})",
                    job.id(),
                    e.getClass().getSimpleName());
            verdict = "GRADER_UNAVAILABLE";
        }
        checks.finish(job, verdict);
    }

    @PreDestroy
    void stop() {
        executor.shutdownNow();
    }
}
