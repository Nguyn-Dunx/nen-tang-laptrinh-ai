package vn.edu.codelearn.platform.common;

import java.time.Instant;
import java.util.List;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.stereotype.Component;

@Component
public class RedisWindowRateLimiter {

    private static final DefaultRedisScript<Long> INCREMENT_WITH_EXPIRY =
            new DefaultRedisScript<>(
                    """
                    local count = redis.call('INCR', KEYS[1])
                    if count == 1 then
                        redis.call('EXPIRE', KEYS[1], ARGV[1])
                    end
                    return count
                    """,
                    Long.class);

    private final StringRedisTemplate redis;

    RedisWindowRateLimiter(StringRedisTemplate redis) {
        this.redis = redis;
    }

    public boolean allow(String bucket, long maxRequests, long windowSeconds) {
        long window = currentWindow(windowSeconds);
        Long count = increment(bucket, window, windowSeconds);
        return count != null && count <= maxRequests;
    }

    public WindowUsage acquire(String bucket, long maxRequests, long windowSeconds) {
        long window = currentWindow(windowSeconds);
        Long count = increment(bucket, window, windowSeconds);
        if (count == null) {
            throw new IllegalStateException("Redis rate-limit increment returned no count");
        }
        return usage(count, maxRequests, window, windowSeconds);
    }

    public WindowUsage peek(String bucket, long maxRequests, long windowSeconds) {
        long window = currentWindow(windowSeconds);
        String value = redis.opsForValue().get(key(bucket, window));
        long used = value == null ? 0 : Long.parseLong(value);
        return usage(used, maxRequests, window, windowSeconds);
    }

    private Long increment(String bucket, long window, long windowSeconds) {
        return redis.execute(
                INCREMENT_WITH_EXPIRY, List.of(key(bucket, window)), Long.toString(windowSeconds));
    }

    private long currentWindow(long windowSeconds) {
        return Math.floorDiv(Instant.now().getEpochSecond(), windowSeconds);
    }

    private String key(String bucket, long window) {
        return bucket + ":" + window;
    }

    private WindowUsage usage(long used, long limit, long window, long windowSeconds) {
        long remaining = Math.max(0, limit - used);
        Instant resetAt = Instant.ofEpochSecond(Math.multiplyExact(window + 1, windowSeconds));
        return new WindowUsage(used, limit, remaining, resetAt);
    }

    public record WindowUsage(long used, long limit, long remaining, Instant resetAt) {}
}
