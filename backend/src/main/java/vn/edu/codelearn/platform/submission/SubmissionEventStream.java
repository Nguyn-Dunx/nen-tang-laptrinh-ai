package vn.edu.codelearn.platform.submission;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.annotation.PreDestroy;
import java.io.IOException;
import java.time.Duration;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.Executors;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.atomic.AtomicBoolean;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import vn.edu.codelearn.platform.common.ApiException;
import vn.edu.codelearn.platform.identity.CurrentUser;

@Component
class SubmissionEventStream {

    private static final Duration MAX_OPEN = Duration.ofSeconds(60);
    private static final Duration INTERVAL = Duration.ofMillis(1_500);
    private static final int KEEPALIVE_TICKS = 7;
    private static final int MAX_TOTAL = 32;
    private static final int MAX_PER_USER = 3;

    private final CurrentUser currentUser;
    private final SubmissionRepository submissions;
    private final Map<Long, Integer> byUser = new HashMap<>();
    private final java.util.concurrent.ExecutorService executor =
            Executors.newVirtualThreadPerTaskExecutor();
    private int active;

    SubmissionEventStream(CurrentUser currentUser, SubmissionRepository submissions) {
        this.currentUser = currentUser;
        this.submissions = submissions;
    }

    SseEmitter open(long id) throws IOException {
        long owner = currentUser.id();
        String initial =
                submissions
                        .statusForUser(id, owner)
                        .orElseThrow(
                                () ->
                                        new ApiException(
                                                HttpStatus.NOT_FOUND, "SUBMISSION_NOT_FOUND"));
        var emitter = new SseEmitter(MAX_OPEN.toMillis());
        if (!pending(initial)) {
            send(emitter, id, initial);
            emitter.complete();
            return emitter;
        }
        acquire(owner);
        var stopped = new AtomicBoolean();
        emitter.onCompletion(() -> stopped.set(true));
        emitter.onTimeout(() -> stopped.set(true));
        emitter.onError(error -> stopped.set(true));
        try {
            send(emitter, id, initial);
            executor.execute(() -> watch(emitter, id, owner, initial, stopped));
        } catch (IOException | RuntimeException exception) {
            release(owner);
            if (exception instanceof RejectedExecutionException) {
                throw new ApiException(
                        HttpStatus.SERVICE_UNAVAILABLE, "SUBMISSION_STREAM_UNAVAILABLE");
            }
            throw exception;
        }
        return emitter;
    }

    private void watch(
            SseEmitter emitter, long id, long userId, String last, AtomicBoolean stopped) {
        long deadline = System.nanoTime() + MAX_OPEN.toNanos();
        int quietTicks = 0;
        try {
            while (!stopped.get() && System.nanoTime() < deadline) {
                Thread.sleep(INTERVAL);
                if (stopped.get()) {
                    break;
                }
                var status = submissions.statusForUser(id, userId);
                if (status.isEmpty()) {
                    break;
                }
                String current = status.get();
                if (!last.equals(current)) {
                    send(emitter, id, current);
                    last = current;
                    quietTicks = 0;
                } else if (++quietTicks == KEEPALIVE_TICKS) {
                    emitter.send(SseEmitter.event().comment("keep-alive"));
                    quietTicks = 0;
                }
                if (!pending(current)) {
                    break;
                }
            }
            emitter.complete();
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            emitter.complete();
        } catch (DataAccessException exception) {
            emitter.complete();
        } catch (IOException | IllegalStateException exception) {
            // The emitter uses its container error callbacks when the connection closes.
        } finally {
            release(userId);
        }
    }

    private static boolean pending(String status) {
        return "QUEUED".equals(status) || "RUNNING".equals(status);
    }

    private static void send(SseEmitter emitter, long id, String status) throws IOException {
        emitter.send(
                SseEmitter.event()
                        .name("status")
                        .data(new StatusEvent(id, status), MediaType.APPLICATION_JSON));
    }

    private synchronized void acquire(long owner) {
        int count = byUser.getOrDefault(owner, 0);
        if (count >= MAX_PER_USER || active >= MAX_TOTAL) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "SUBMISSION_STREAM_LIMIT");
        }
        byUser.put(owner, count + 1);
        active++;
    }

    private synchronized void release(long owner) {
        byUser.computeIfPresent(owner, (key, count) -> count == 1 ? null : count - 1);
        active--;
    }

    @PreDestroy
    void stop() {
        executor.shutdownNow();
    }

    record StatusEvent(@JsonProperty("submission_id") long submissionId, String status) {}
}
