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
}
