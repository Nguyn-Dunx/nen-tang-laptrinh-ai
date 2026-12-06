package vn.edu.codelearn.platform.submission;

import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import io.micrometer.core.instrument.binder.MeterBinder;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

@Component
@Profile("!worker")
class SubmissionMetrics implements MeterBinder {

    private final JdbcClient jdbc;

    SubmissionMetrics(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public void bindTo(MeterRegistry registry) {
        Gauge.builder("codelearn.sandbox.queue.oldest", this, SubmissionMetrics::oldestReadySeconds)
                .baseUnit("seconds")
                .description("Age of the oldest eligible queued submission")
                .register(registry);
        Gauge.builder("codelearn.sandbox.submissions", this, SubmissionMetrics::queuedCount)
                .tag("state", "queued")
                .register(registry);
        Gauge.builder("codelearn.sandbox.submissions", this, SubmissionMetrics::runningCount)
                .tag("state", "running")
                .register(registry);
        Gauge.builder("codelearn.sandbox.failed.recent", this, SubmissionMetrics::recentFailures)
                .description("Infrastructure failures in the last five minutes")
                .register(registry);
    }

    private double oldestReadySeconds() {
        return gauge(
                """
                SELECT COALESCE(EXTRACT(EPOCH FROM CURRENT_TIMESTAMP - MIN(created_at)), 0)
                FROM submission
                WHERE status = 'QUEUED' AND (retry_after IS NULL OR retry_after <= CURRENT_TIMESTAMP)
                """);
    }

    private double queuedCount() {
        return gauge("SELECT COUNT(*) FROM submission WHERE status = 'QUEUED'");
    }

    private double runningCount() {
        return gauge("SELECT COUNT(*) FROM submission WHERE status = 'RUNNING'");
    }

    private double recentFailures() {
        return gauge(
                """
                SELECT COUNT(*) FROM submission
                WHERE status = 'FAILED' AND finished_at > CURRENT_TIMESTAMP - INTERVAL '5 minutes'
                """);
    }

    private double gauge(String sql) {
        return jdbc.sql(sql).query(Double.class).single();
    }
}
