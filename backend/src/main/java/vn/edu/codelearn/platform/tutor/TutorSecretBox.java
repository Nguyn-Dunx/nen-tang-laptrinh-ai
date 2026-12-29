package vn.edu.codelearn.platform.tutor;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Base64;
import javax.crypto.Cipher;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

final class TutorSecretBox {

    private static final String PREFIX = "enc:v1:";
    private static final int IV_BYTES = 12;
    private static final int TAG_BITS = 128;
    private static final SecureRandom RANDOM = new SecureRandom();

    private final SecretKey key;

    TutorSecretBox(String secret) {
        this.key = secret == null || secret.isBlank() ? null : deriveKey(secret.strip());
    }

    boolean available() {
        return key != null;
    }

    static boolean protectedValue(String stored) {
        return stored != null && stored.startsWith("enc:");
    }

    String encrypt(String plaintext) {
        String cleaned = plaintext == null ? "" : plaintext.strip();
        if (!cleaned.isEmpty() && key == null)
            throw new vn.edu.codelearn.platform.common.ApiException(
                    org.springframework.http.HttpStatus.BAD_REQUEST,
                    "TUTOR_CONFIG_SECRET_REQUIRED");
        if (cleaned.isEmpty()) {
            return cleaned;
        }
        try {
            byte[] iv = new byte[IV_BYTES];
            RANDOM.nextBytes(iv);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, key, new GCMParameterSpec(TAG_BITS, iv));
            byte[] ciphertext = cipher.doFinal(cleaned.getBytes(StandardCharsets.UTF_8));
            byte[] payload = new byte[IV_BYTES + ciphertext.length];
            System.arraycopy(iv, 0, payload, 0, IV_BYTES);
            System.arraycopy(ciphertext, 0, payload, IV_BYTES, ciphertext.length);
            return PREFIX + Base64.getEncoder().encodeToString(payload);
        } catch (GeneralSecurityException exception) {
            throw new IllegalStateException("Could not protect Tutor API key", exception);
        }
    }

    String decrypt(String stored) {
        if (stored == null || stored.isBlank()) {
            return "";
        }
        if (!protectedValue(stored)) {
            return stored.strip();
        }
        if (!stored.startsWith(PREFIX) || key == null) {
            return "";
        }
        try {
            byte[] payload = Base64.getDecoder().decode(stored.substring(PREFIX.length()));
            if (payload.length <= IV_BYTES + TAG_BITS / 8) return "";
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(
                    Cipher.DECRYPT_MODE, key, new GCMParameterSpec(TAG_BITS, payload, 0, IV_BYTES));
            byte[] plain = cipher.doFinal(payload, IV_BYTES, payload.length - IV_BYTES);
            return new String(plain, StandardCharsets.UTF_8).strip();
        } catch (GeneralSecurityException | IllegalArgumentException exception) {
            return "";
        }
    }

    static String mask(String apiKey) {
        if (apiKey == null || apiKey.isBlank()) {
            return "";
        }
        String trimmed = apiKey.strip();
        if (trimmed.length() <= 12) {
            return "••••••••";
        }
        int prefixLength = Math.min(6, trimmed.length() - 4);
        String tail = trimmed.substring(trimmed.length() - 4);
        return trimmed.substring(0, prefixLength) + "••••" + tail;
    }

    private static SecretKey deriveKey(String secret) {
        try {
            byte[] digest =
                    MessageDigest.getInstance("SHA-256")
                            .digest(secret.getBytes(StandardCharsets.UTF_8));
            return new SecretKeySpec(digest, "AES");
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 unavailable", exception);
        }
    }
}
