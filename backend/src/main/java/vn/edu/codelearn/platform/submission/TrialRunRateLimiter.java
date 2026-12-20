package vn.edu.codelearn.platform.submission;

import org.springframework.stereotype.Component;
import vn.edu.codelearn.platform.common.RedisWindowRateLimiter;

@Component
class TrialRunRateLimiter {

    private final RedisWindowRateLimiter limiter;

    TrialRunRateLimiter(RedisWindowRateLimiter limiter) {
        this.limiter = limiter;
    }

    boolean allow(long userId, long maxRequests, long windowSeconds) {
        return limiter.allow("sandbox:trial-rate:" + userId, maxRequests, windowSeconds);
    }
}
