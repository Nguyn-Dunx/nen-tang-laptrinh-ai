package vn.edu.codelearn.platform.submission;

import org.springframework.stereotype.Component;
import vn.edu.codelearn.platform.common.RedisWindowRateLimiter;

@Component
class SubmissionRateLimiter {

    private final RedisWindowRateLimiter limiter;

    SubmissionRateLimiter(RedisWindowRateLimiter limiter) {
        this.limiter = limiter;
    }

    boolean allow(long userId, long maxRequests, long windowSeconds) {
        return limiter.allow("sandbox:rate:" + userId, maxRequests, windowSeconds);
    }

    RedisWindowRateLimiter.WindowUsage acquire(long userId, long maxRequests, long windowSeconds) {
        return limiter.acquire("sandbox:rate:" + userId, maxRequests, windowSeconds);
    }

    RedisWindowRateLimiter.WindowUsage peek(long userId, long maxRequests, long windowSeconds) {
        return limiter.peek("sandbox:rate:" + userId, maxRequests, windowSeconds);
    }
}
