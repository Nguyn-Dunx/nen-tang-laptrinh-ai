package vn.edu.codelearn.platform.tutor;

import java.time.Instant;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import vn.edu.codelearn.platform.common.ApiException;
import vn.edu.codelearn.platform.common.RedisWindowRateLimiter;

@Component
class TutorQuota {

    private static final Logger LOG = LoggerFactory.getLogger(TutorQuota.class);
    private static final long DAY_SECONDS = 86_400;
    private static final DefaultRedisScript<Long> RESERVE =
            new DefaultRedisScript<>(
                    """
            local global = tonumber(redis.call('HGET', KEYS[1], 'total') or '0')
            local user = tonumber(redis.call('HGET', KEYS[1], ARGV[1]) or '0')
            if global >= tonumber(ARGV[2]) or user >= tonumber(ARGV[3]) then return 0 end
            redis.call('HINCRBY', KEYS[1], 'total', 1)
            redis.call('HINCRBY', KEYS[1], ARGV[1], 1)
            if redis.call('TTL', KEYS[1]) == -1 then redis.call('EXPIRE', KEYS[1], ARGV[4]) end
            return 1
            """,
                    Long.class);
    private static final DefaultRedisScript<Long> REFUND =
            new DefaultRedisScript<>(
                    """
            local user = tonumber(redis.call('HGET', KEYS[1], ARGV[1]) or '0')
            if user == 0 then return 0 end
            if user == 1 then redis.call('HDEL', KEYS[1], ARGV[1])
            else redis.call('HINCRBY', KEYS[1], ARGV[1], -1) end
            redis.call('HINCRBY', KEYS[1], 'total', -1)
            return 1
            """,
                    Long.class);

    private final StringRedisTemplate redis;
    private final RedisWindowRateLimiter rate;
    private final int perMinute;
    private final int perUserDay;
    private final int totalPerDay;

    TutorQuota(
            StringRedisTemplate redis,
            RedisWindowRateLimiter rate,
            @Value("${app.tutor.max-per-minute}") int perMinute,
            @Value("${app.tutor.max-per-user-day}") int perUserDay,
            @Value("${app.tutor.max-total-per-day}") int totalPerDay) {
        if (perMinute < 1 || perUserDay < 1 || totalPerDay < 1) {
            throw new IllegalArgumentException("Tutor quota must be positive");
        }
        this.redis = redis;
        this.rate = rate;
        this.perMinute = perMinute;
        this.perUserDay = perUserDay;
        this.totalPerDay = totalPerDay;
    }

    Reservation reserve(long userId) {
        long now = Instant.now().getEpochSecond();
        String key = "tutor:day:" + Math.floorDiv(now, DAY_SECONDS);
        String field = "user:" + userId;
        try {
            if (!rate.allow("tutor:rate:" + userId, perMinute, 60)) {
                throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "TUTOR_RATE_LIMITED");
            }
            Long allowed =
                    redis.execute(
                            RESERVE,
                            List.of(key),
                            field,
                            Integer.toString(totalPerDay),
                            Integer.toString(perUserDay),
                            Long.toString(DAY_SECONDS - Math.floorMod(now, DAY_SECONDS) + 60));
            if (!Long.valueOf(1).equals(allowed)) {
                throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "TUTOR_QUOTA_EXCEEDED");
            }
            return new Reservation(key, field);
        } catch (DataAccessException exception) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "TUTOR_UNAVAILABLE");
        }
    }

    void refund(Reservation reservation) {
        try {
            redis.execute(REFUND, List.of(reservation.key()), reservation.field());
        } catch (DataAccessException exception) {
            LOG.warn("Tutor quota refund failed");
        }
    }

    record Reservation(String key, String field) {}
}
