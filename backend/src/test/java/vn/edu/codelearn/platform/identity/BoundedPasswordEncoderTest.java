package vn.edu.codelearn.platform.identity;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.ArrayList;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.password.PasswordEncoder;

class BoundedPasswordEncoderTest {

    @Test
    void neverRunsMoreHashesThanAllowed() throws Exception {
        var running = new AtomicInteger();
        var peak = new AtomicInteger();
        var encoder =
                new BoundedPasswordEncoder(
                        stub(
                                () -> {
                                    peak.accumulateAndGet(running.incrementAndGet(), Math::max);
                                    sleep();
                                    running.decrementAndGet();
                                }),
                        2);

        try (var executor = Executors.newFixedThreadPool(12)) {
            var results = new ArrayList<Future<Boolean>>();
            for (int i = 0; i < 12; i++) {
                results.add(executor.submit(() -> encoder.matches("raw", "hash")));
            }
            for (var result : results) {
                assertThat(result.get()).isTrue();
            }
        }

        assertThat(peak).hasValue(2);
    }

    @Test
    void releasesPermitWhenHashingFails() {
        var encoder =
                new BoundedPasswordEncoder(
                        stub(
                                () -> {
                                    throw new IllegalStateException("hash failed");
                                }),
                        1);

        for (int i = 0; i < 2; i++) {
            assertThatThrownBy(() -> encoder.encode("raw"))
                    .isInstanceOf(IllegalStateException.class);
        }
    }

    private static PasswordEncoder stub(Runnable work) {
        return new PasswordEncoder() {
            @Override
            public String encode(CharSequence rawPassword) {
                work.run();
                return "hash";
            }

            @Override
            public boolean matches(CharSequence rawPassword, String encodedPassword) {
                work.run();
                return true;
            }
        };
    }

    private static void sleep() {
        try {
            Thread.sleep(50);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
        }
    }
}
