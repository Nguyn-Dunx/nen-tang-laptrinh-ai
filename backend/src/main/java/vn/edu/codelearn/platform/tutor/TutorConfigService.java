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
            @Value("${app.tutor.config-secret:}") String configSecret) {
        this.repository = repository;
        this.audits = audits;
        this.currentUser = currentUser;
        this.secrets = new TutorSecretBox(configSecret);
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
        ResolvedKey key = resolveKey(row == null ? null : row.apiKey());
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

        var existing = repository.load().orElse(null);
        String storedKey = nextStoredKey(input, existing);
        if (Boolean.TRUE.equals(input.enabled())) {
            requireEnabledCredentials(model, resolveKey(storedKey).value());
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
        audits.record("TUTOR", actorId, auditSummary(input, dialect, model));
    }

    private static String auditSummary(
            TutorAdminViews.UpdateSettings input,
            TutorConfiguration.Dialect dialect,
            String model) {
        return String.format(
                "enabled=%s, provider=%s, model=%s, quota=%d/%d/%d, tiers=%d/%d/%d",
                input.enabled(),
                dialect.name(),
                model.isEmpty() ? "-" : model,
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
        String apiKey =
                cleanText(input.apiKey()).isEmpty()
                        ? resolve().apiKey()
                        : cleanText(input.apiKey());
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
                    true, elapsedMs, model, trimPreview(probe.text()), null);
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

    private ResolvedKey resolveKey(String dbStored) {
        String decrypted = secrets.decrypt(dbStored);
        if (!decrypted.isEmpty()) {
            return new ResolvedKey(decrypted, "DATABASE");
        }
        if (!defaults.apiKey().isEmpty()) {
            return new ResolvedKey(defaults.apiKey(), "ENV");
        }
        return new ResolvedKey("", "NONE");
    }

    private String nextStoredKey(
            TutorAdminViews.UpdateSettings input, TutorConfigRepository.StoredRow existing) {
        if (input.clearApiKey()) {
            return null;
        }
        String candidate = cleanText(input.apiKey());
        if (!candidate.isEmpty()) {
            return secrets.encrypt(candidate);
        }
        return existing == null ? null : existing.apiKey();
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

    private static String trimPreview(String text) {
        if (text == null) {
            return "";
        }
        return text.length() <= 160 ? text : text.substring(0, 160) + "…";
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

    private record ResolvedKey(String value, String source) {}

    record ResolvedConfig(
            boolean enabled,
            boolean explicitlyDisabled,
            TutorConfiguration.Dialect dialect,
            String apiBaseUrl,
            String model,
            String apiKey,
            String apiKeySource,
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
