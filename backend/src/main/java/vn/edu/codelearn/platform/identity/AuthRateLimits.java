package vn.edu.codelearn.platform.identity;

import java.util.Locale;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataAccessException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import vn.edu.codelearn.platform.common.ApiException;
import vn.edu.codelearn.platform.common.RedisWindowRateLimiter;

@Component
class AuthRateLimits {

    private final RedisWindowRateLimiter limiter;
    private final int ipRequests;
    private final int accountRequests;
    private final long windowSeconds;

    AuthRateLimits(
            RedisWindowRateLimiter limiter,
            @Value("${app.auth.rate.ip-requests}") int ipRequests,
            @Value("${app.auth.rate.account-requests}") int accountRequests,
            @Value("${app.auth.rate.window-seconds}") long windowSeconds) {
        if (ipRequests < 1 || accountRequests < 1 || windowSeconds < 1) {
            throw new IllegalArgumentException("Account rate limits must be positive");
        }
        this.limiter = limiter;
        this.ipRequests = ipRequests;
        this.accountRequests = accountRequests;
        this.windowSeconds = windowSeconds;
    }

    void check(String action, String remoteAddress, String email) {
        try {
            if (!allowed(action, "ip", remoteAddress, ipRequests)
                    || (email != null
                            && !allowed(
                                    action,
                                    "email",
                                    email.toLowerCase(Locale.ROOT),
                                    accountRequests))) {
                throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "AUTH_RATE_LIMITED");
            }
        } catch (DataAccessException exception) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "AUTH_UNAVAILABLE");
        }
    }

    private boolean allowed(String action, String scope, String subject, int limit) {
        return limiter.allow(
                "auth:rate:" + action + ":" + scope + ":" + AccountTokens.hash(subject),
                limit,
                windowSeconds);
    }
}
