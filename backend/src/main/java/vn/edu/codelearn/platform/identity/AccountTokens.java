package vn.edu.codelearn.platform.identity;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.util.Base64;
import java.util.HexFormat;

final class AccountTokens {

    static final String FORMAT = "[A-Za-z0-9_-]{43}";
    private static final SecureRandom RANDOM = new SecureRandom();

    private AccountTokens() {}

    static String generate() {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    static String hash(String value) {
        try {
            byte[] digest =
                    MessageDigest.getInstance("SHA-256")
                            .digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("Missing SHA-256 support", exception);
        }
    }

    enum Purpose {
        VERIFY_EMAIL(Duration.ofHours(24), "/verify-email", "Xác minh email EduSky"),
        RESET_PASSWORD(Duration.ofMinutes(30), "/reset-password", "Đặt lại mật khẩu EduSky");

        final Duration ttl;
        final String path;
        final String subject;

        Purpose(Duration ttl, String path, String subject) {
            this.ttl = ttl;
            this.path = path;
            this.subject = subject;
        }
    }
}
