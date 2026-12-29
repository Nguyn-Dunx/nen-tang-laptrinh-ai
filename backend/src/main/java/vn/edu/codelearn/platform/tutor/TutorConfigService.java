package vn.edu.codelearn.platform.tutor;

import java.time.Instant;
import java.util.Map;
import java.util.Objects;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.codelearn.platform.common.ApiException;
import vn.edu.codelearn.platform.common.ConfigAuditRepository;
import vn.edu.codelearn.platform.identity.CurrentUser;

@Service
class TutorConfigService {

    static final int DEFAULT_MAX_OUTPUT_TOKENS = 450;
    static final int DEFAULT_TIMEOUT_SECONDS = 15;
    static final int DEFAULT_TIER2_THRESHOLD = 2;
    static final int DEFAULT_TIER3_THRESHOLD = 4;
    static final int DEFAULT_SOLUTION_UNLOCK_THRESHOLD = 6;

    private final TutorConfigRepository repository;
    private final ConfigAuditRepository audits;
    private final CurrentUser currentUser;
    private final TutorSecretBox secrets;
    private final EnvDefaults defaults;

    TutorConfigService(
            TutorConfigRepository repository,
            ConfigAuditRepository audits,
            CurrentUser currentUser,
            @Value("${app.tutor.enabled:false}") boolean envEnabled,
            @Value("${app.tutor.provider:openai}") String envProvider,
            @Value("${app.tutor.api-base-url:}") String envApiBaseUrl,
            @Value("${app.tutor.api-key:}") String envApiKey,
            @Value("${app.tutor.model:}") String envModel,
            @Value("${app.tutor.max-per-minute:4}") int envMaxPerMinute,
            @Value("${app.tutor.max-per-user-day:30}") int envMaxPerUserDay,
            @Value("${app.tutor.max-total-per-day:150}") int envMaxTotalPerDay,
            TutorSecretBox secrets) {
        this.repository = repository;
        this.audits = audits;
        this.currentUser = currentUser;
        this.secrets = secrets;
        this.defaults =
                new EnvDefaults(
                        envEnabled,
                        TutorConfiguration.dialect(envProvider),
                        cleanText(envApiBaseUrl),
                        cleanText(envApiKey),
                        cleanText(envModel),
                        Math.max(envMaxPerMinute, 1),
                        Math.max(envMaxPerUserDay, 1),
                        Math.max(envMaxTotalPerDay, 1));
    }

    @Transactional(readOnly = true)
    ResolvedConfig resolve() {
        var row = repository.load().orElse(null);
        boolean explicitlyDisabled = row != null && Boolean.FALSE.equals(row.enabled());
        boolean enabled = row != null && row.enabled() != null ? row.enabled() : defaults.enabled();
        var dialect =
                row != null && row.provider() != null
                        ? TutorConfiguration.dialect(row.provider())
                        : defaults.dialect();
        String baseUrl = resolveBaseUrl(dialect, row == null ? null : row.apiBaseUrl());
        String model =
                row != null && row.model() != null ? cleanText(row.model()) : defaults.model();
        ResolvedKey key = resolveKey(row == null ? null : row.apiKey(), dialect, baseUrl);
        String prompt =
                row != null && row.systemPrompt() != null && !row.systemPrompt().isBlank()
                        ? row.systemPrompt().strip()
                        : SpringAiTutorProvider.DEFAULT_INSTRUCTIONS;
        return buildResolved(
                enabled, explicitlyDisabled, dialect, baseUrl, model, key, prompt, row);
    }

    @Transactional(readOnly = true)
    TutorAdminViews.Settings getAdminSettings() {
        return toView(resolve());
    }

    @Transactional
    TutorAdminViews.Settings updateSettings(TutorAdminViews.UpdateSettings input) {
        var dialect = parseDialect(input.provider());
        String baseUrl = normalizeAndValidateUrl(dialect, input.apiBaseUrl(), input.enabled());
        String model = cleanText(input.model());
        validateNumericBounds(input);

        repository.lockForUpdate();
        var existing = repository.load().orElseThrow();
        String storedKey = nextStoredKey(input, existing, dialect, baseUrl);
        if (Boolean.TRUE.equals(input.enabled())) {
            requireEnabledCredentials(model, resolveKey(storedKey, dialect, baseUrl).value());
        }
        persistAndAudit(input, dialect, baseUrl, model, storedKey);
        return toView(resolve());
    }

    private void persistAndAudit(
            TutorAdminViews.UpdateSettings input,
            TutorConfiguration.Dialect dialect,
            String baseUrl,
            String model,
            String storedKey) {
        long actorId = currentUser.id();
        repository.save(
                new TutorConfigRepository.StoredUpdate(
                        input.enabled(),
                        dialect.name(),
                        baseUrl.isEmpty() ? null : baseUrl,
                        model.isEmpty() ? null : model,
                        storedKey,
                        input.systemPrompt().strip(),
                        input.maxPerMinute(),
                        input.maxPerUserDay(),
                        input.maxTotalPerDay(),
                        input.maxOutputTokens(),
                        input.requestTimeoutSeconds(),
                        input.tier2Threshold(),
                        input.tier3Threshold(),
                        input.solutionUnlockThreshold(),
                        actorId));
        audits.record("TUTOR", actorId, auditSummary(input, dialect));
    }

    private static String auditSummary(
            TutorAdminViews.UpdateSettings input, TutorConfiguration.Dialect dialect) {
        String action =
                input.clearApiKey()
                        ? "đã xóa"
                        : cleanText(input.apiKey()).isEmpty() ? "giữ nguyên" : "đã cập nhật";
        return String.format(
                "AI %s · %s · API key %s · Hạn mức %d/%d/%d · Gợi ý %d/%d/%d",
                input.enabled() ? "bật" : "tắt",
                dialect.name(),
                action,
                input.maxPerMinute(),
                input.maxPerUserDay(),
                input.maxTotalPerDay(),
                input.tier2Threshold(),
                input.tier3Threshold(),
                input.solutionUnlockThreshold());
    }

    TutorAdminViews.TestConnectionResult testConnection(
            TutorAdminViews.TestConnectionRequest input) {
        var dialect = parseDialect(input.provider());
        String baseUrl = normalizeAndValidateUrl(dialect, input.apiBaseUrl(), true);
        String model = cleanText(input.model());
        String apiKey = cleanText(input.apiKey());
        if (apiKey.isEmpty()) {
            var current = resolve();
            requireSameTarget(current.dialect(), current.apiBaseUrl(), dialect, baseUrl);
            if (current.keyProtection().equals("RECOVERY_REQUIRED")) throw recoveryRequired();
            apiKey = current.apiKey();
        }
        requireEnabledCredentials(model, apiKey);
        return runProbe(apiKey, model, dialect.name(), baseUrl);
    }

    private TutorAdminViews.TestConnectionResult runProbe(
            String apiKey, String model, String dialectName, String baseUrl) {
        long started = System.nanoTime();
        try {
            var tempProvider =
                    TutorConfiguration.chatProvider(
                            apiKey,
                            model,
                            dialectName,
                            baseUrl,
                            "Trả lời ngắn gọn bằng chữ OK.",
                            128,
                            15);
            var probe =
                    tempProvider.generate(
                            new TutorContextReader.Context(
                                    "Kiểm tra kết nối",
                                    "Xác nhận kết nối tới nhà cung cấp AI.",
                                    null,
                                    null,
                                    null,
                                    1),
                            "Trả lời OK.");
            long elapsedMs = (System.nanoTime() - started) / 1_000_000L;
            return new TutorAdminViews.TestConnectionResult(
                    true,
                    elapsedMs,
                    model,
                    "OK".equalsIgnoreCase(probe.text().strip()) ? "OK" : null,
                    null);
        } catch (TutorProvider.Unavailable exception) {
            long elapsedMs = (System.nanoTime() - started) / 1_000_000L;
            return new TutorAdminViews.TestConnectionResult(
                    false,
                    elapsedMs,
                    model,
                    null,
                    "Không thể nhận phản hồi hợp lệ từ nhà cung cấp AI. Hãy kiểm tra URL, API key, tên model hoặc tăng Max Output Tokens nếu dùng model reasoning.");
        }
    }

    private ResolvedConfig buildResolved(
            boolean enabled,
            boolean explicitlyDisabled,
            TutorConfiguration.Dialect dialect,
            String baseUrl,
            String model,
            ResolvedKey key,
            String prompt,
            TutorConfigRepository.StoredRow row) {
        return new ResolvedConfig(
                enabled,
                explicitlyDisabled,
                dialect,
                baseUrl,
                model,
                key.value(),
                key.source(),
                key.protection(),
                prompt,
                pick(row == null ? null : row.maxPerMinute(), defaults.maxPerMinute()),
                pick(row == null ? null : row.maxPerUserDay(), defaults.maxPerUserDay()),
                pick(row == null ? null : row.maxTotalPerDay(), defaults.maxTotalPerDay()),
                pick(row == null ? null : row.maxOutputTokens(), DEFAULT_MAX_OUTPUT_TOKENS),
                pick(row == null ? null : row.requestTimeoutSeconds(), DEFAULT_TIMEOUT_SECONDS),
                pick(row == null ? null : row.tier2Threshold(), DEFAULT_TIER2_THRESHOLD),
                pick(row == null ? null : row.tier3Threshold(), DEFAULT_TIER3_THRESHOLD),
                pick(
                        row == null ? null : row.solutionUnlockThreshold(),
                        DEFAULT_SOLUTION_UNLOCK_THRESHOLD),
                row == null ? null : row.updatedAt(),
                row == null ? null : row.updatedByEmail());
    }

    private String resolveBaseUrl(TutorConfiguration.Dialect dialect, String dbUrl) {
        String raw = dbUrl != null ? cleanText(dbUrl) : defaults.apiBaseUrl();
        if (raw.isEmpty() && dialect == TutorConfiguration.Dialect.OPENAI) {
            return TutorConfiguration.OPENAI_BASE_URL;
        }
        return raw.replaceFirst("/+$", "");
    }

    private ResolvedKey resolveKey(String stored, TutorConfiguration.Dialect dialect, String url) {
        String protection = secrets.available() ? "READY" : "UNAVAILABLE";
        if (TutorSecretBox.protectedValue(stored)) {
            String decrypted = secrets.decrypt(stored);
            return new ResolvedKey(
                    decrypted, "DATABASE", decrypted.isEmpty() ? "RECOVERY_REQUIRED" : "ENCRYPTED");
        }
        if (!cleanText(stored).isEmpty()) {
            return new ResolvedKey(
                    cleanText(stored), "DATABASE", secrets.available() ? "LEGACY" : "UNAVAILABLE");
        }
        if (!defaults.apiKey().isEmpty()
                && defaults.dialect() == dialect
                && resolveBaseUrl(defaults.dialect(), null).equals(url)) {
            return new ResolvedKey(defaults.apiKey(), "ENV", protection);
        }
        return new ResolvedKey("", "NONE", protection);
    }

    private static ApiException recoveryRequired() {
        return new ApiException(HttpStatus.CONFLICT, "TUTOR_KEY_RECOVERY_REQUIRED");
    }

    private static void requireSameTarget(
            TutorConfiguration.Dialect current,
            String url,
            TutorConfiguration.Dialect next,
            String nextUrl) {
        if (current != next || !url.equals(nextUrl)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "TUTOR_NEW_KEY_REQUIRED");
        }
    }

    private String nextStoredKey(
            TutorAdminViews.UpdateSettings input,
            TutorConfigRepository.StoredRow existing,
            TutorConfiguration.Dialect dialect,
            String baseUrl) {
        String stored = existing.apiKey();
        if (TutorSecretBox.protectedValue(stored) && secrets.decrypt(stored).isEmpty())
            throw recoveryRequired();
        String candidate = cleanText(input.apiKey());
        if (input.clearApiKey()) {
            if (!candidate.isEmpty()) throw invalid("AMBIGUOUS_KEY_ACTION");
            if (Boolean.TRUE.equals(input.enabled())) {
                requireSameTarget(
                        defaults.dialect(),
                        resolveBaseUrl(defaults.dialect(), null),
                        dialect,
                        baseUrl);
            }
            return null;
        }
        if (!candidate.isEmpty()) {
            if (baseUrl.isBlank()) throw invalid("INVALID_API_BASE_URL");
            return secrets.encrypt(candidate);
        }
        var previous =
                existing.provider() == null
                        ? defaults.dialect()
                        : parseDialect(existing.provider());
        String previousUrl = resolveBaseUrl(previous, existing.apiBaseUrl());
        if (!cleanText(stored).isEmpty() || Boolean.TRUE.equals(input.enabled())) {
            requireSameTarget(previous, previousUrl, dialect, baseUrl);
        }
        if (!cleanText(stored).isEmpty() && !TutorSecretBox.protectedValue(stored))
            return secrets.encrypt(stored);
        return stored;
    }

    private TutorConfiguration.Dialect parseDialect(String provider) {
        try {
            return TutorConfiguration.dialect(provider);
        } catch (IllegalArgumentException exception) {
            throw invalid("INVALID_PROVIDER");
        }
    }

    private String normalizeAndValidateUrl(
            TutorConfiguration.Dialect dialect, String apiBaseUrl, boolean required) {
        String cleaned = cleanText(apiBaseUrl).replaceFirst("/+$", "");
        if (cleaned.isEmpty() && !required && dialect != TutorConfiguration.Dialect.OPENAI) {
            return "";
        }
        try {
            return TutorConfiguration.endpoint(dialect, cleaned);
        } catch (IllegalArgumentException exception) {
            throw invalid("INVALID_API_BASE_URL");
        }
    }

    private void validateNumericBounds(TutorAdminViews.UpdateSettings input) {
        if (input.maxPerUserDay() > input.maxTotalPerDay()) {
            throw invalid("INVALID_QUOTA_ORDER");
        }
        if (input.tier2Threshold() > input.tier3Threshold()
                || input.tier3Threshold() > input.solutionUnlockThreshold()) {
            throw invalid("INVALID_THRESHOLD_ORDER");
        }
    }

    private void requireEnabledCredentials(String model, String apiKey) {
        if (model.isEmpty()) {
            throw invalid("MISSING_MODEL");
        }
        if (apiKey.isEmpty()) {
            throw invalid("MISSING_API_KEY");
        }
    }

    private ApiException invalid(String reason) {
        return new ApiException(
                HttpStatus.BAD_REQUEST, "TUTOR_CONFIG_INVALID", Map.of("reason", reason));
    }

    private TutorAdminViews.Settings toView(ResolvedConfig resolved) {
        return new TutorAdminViews.Settings(
                resolved.enabled(),
                resolved.dialect().name(),
                resolved.apiBaseUrl(),
                resolved.model(),
                !resolved.apiKey().isEmpty(),
                TutorSecretBox.mask(resolved.apiKey()),
                resolved.apiKeySource(),
                resolved.keyProtection(),
                resolved.systemPrompt(),
                SpringAiTutorProvider.DEFAULT_INSTRUCTIONS,
                resolved.maxPerMinute(),
                resolved.maxPerUserDay(),
                resolved.maxTotalPerDay(),
                resolved.maxOutputTokens(),
                resolved.requestTimeoutSeconds(),
                resolved.tier2Threshold(),
                resolved.tier3Threshold(),
                resolved.solutionUnlockThreshold(),
                resolved.updatedAt(),
                resolved.updatedByEmail(),
                audits.recent("TUTOR", 5));
    }

    private static int pick(Integer candidate, int fallback) {
        return candidate != null ? candidate : fallback;
    }

    private static String cleanText(String value) {
        return value == null ? "" : value.strip();
    }

    private record EnvDefaults(
            boolean enabled,
            TutorConfiguration.Dialect dialect,
            String apiBaseUrl,
            String apiKey,
            String model,
            int maxPerMinute,
            int maxPerUserDay,
            int maxTotalPerDay) {}

    private record ResolvedKey(String value, String source, String protection) {}

    record ResolvedConfig(
            boolean enabled,
            boolean explicitlyDisabled,
            TutorConfiguration.Dialect dialect,
            String apiBaseUrl,
            String model,
            String apiKey,
            String apiKeySource,
            String keyProtection,
            String systemPrompt,
            int maxPerMinute,
            int maxPerUserDay,
            int maxTotalPerDay,
            int maxOutputTokens,
            int requestTimeoutSeconds,
            int tier2Threshold,
            int tier3Threshold,
            int solutionUnlockThreshold,
            Instant updatedAt,
            String updatedByEmail) {

        Fingerprint fingerprint() {
            return new Fingerprint(
                    dialect,
                    apiBaseUrl,
                    model,
                    apiKey,
                    systemPrompt,
                    maxOutputTokens,
                    requestTimeoutSeconds);
        }

        boolean isClientConfigured() {
            if (model.isEmpty() || apiKey.isEmpty()) {
                return false;
            }
            try {
                TutorConfiguration.endpoint(dialect, apiBaseUrl);
                return true;
            } catch (IllegalArgumentException exception) {
                return false;
            }
        }
    }

    record Fingerprint(
            TutorConfiguration.Dialect dialect,
            String apiBaseUrl,
            String model,
            String apiKey,
            String systemPrompt,
            int maxOutputTokens,
            int requestTimeoutSeconds) {

        @Override
        public String toString() {
            return "Fingerprint["
                    + Objects.toString(dialect)
                    + ", model="
                    + model
                    + ", maxOutputTokens="
                    + maxOutputTokens
                    + "]";
        }
    }
}
