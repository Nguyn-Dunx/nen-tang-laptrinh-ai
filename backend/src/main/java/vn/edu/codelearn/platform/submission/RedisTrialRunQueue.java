package vn.edu.codelearn.platform.submission;

import org.springframework.data.redis.connection.RedisConnection;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Component;

@Component
class RedisTrialRunQueue implements TrialRunQueue {

    static final String QUEUE_KEY = "sandbox:trial-runs";

    private final StringRedisTemplate redis;

    RedisTrialRunQueue(StringRedisTemplate redis) {
        this.redis = redis;
    }

    @Override
    public void enqueue(long trialRunId) {
        redis.opsForList().leftPush(QUEUE_KEY, Long.toString(trialRunId));
    }

    @Override
    public Long dequeue() {
        String value = redis.opsForList().rightPop(QUEUE_KEY);
        return value == null ? null : Long.valueOf(value);
    }

    @Override
    public void checkConnection() {
        redis.execute(RedisConnection::ping);
    }
}
