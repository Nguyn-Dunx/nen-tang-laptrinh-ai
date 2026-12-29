package vn.edu.codelearn.platform.tutor;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
import org.hibernate.validator.constraints.CodePointLength;
import vn.edu.codelearn.platform.common.ConfigAuditRepository;

final class TutorAdminViews {

    private TutorAdminViews() {}

    record Settings(
            boolean enabled,
            String provider,
            String apiBaseUrl,
            String model,
            boolean hasApiKey,
            String apiKeyMasked,
            String apiKeySource,
            String keyProtection,
            String systemPrompt,
            String defaultSystemPrompt,
            int maxPerMinute,
            int maxPerUserDay,
            int maxTotalPerDay,
            int maxOutputTokens,
            int requestTimeoutSeconds,
            int tier2Threshold,
            int tier3Threshold,
            int solutionUnlockThreshold,
            Instant updatedAt,
            String updatedByEmail,
            List<ConfigAuditRepository.Entry> recentChanges) {}

    record UpdateSettings(
            @NotNull Boolean enabled,
            @NotBlank @Size(max = 40) String provider,
            @Size(max = 500) String apiBaseUrl,
            @Size(max = 200) String model,
            @Size(max = 500) String apiKey,
            Boolean clearApiKey,
            @NotBlank @CodePointLength(max = 4000) String systemPrompt,
            @Min(1) @Max(120) int maxPerMinute,
            @Min(1) @Max(10000) int maxPerUserDay,
            @Min(1) @Max(1000000) int maxTotalPerDay,
            @Min(100) @Max(8192) int maxOutputTokens,
            @Min(5) @Max(120) int requestTimeoutSeconds,
            @Min(1) @Max(50) int tier2Threshold,
            @Min(1) @Max(50) int tier3Threshold,
            @Min(1) @Max(100) int solutionUnlockThreshold) {

        UpdateSettings {
            clearApiKey = Boolean.TRUE.equals(clearApiKey);
        }

        @Override
        public String toString() {
            return "UpdateTutorSettings[provider="
                    + provider
                    + ", model="
                    + model
                    + ", enabled="
                    + enabled
                    + "]";
        }
    }

    record TestConnectionRequest(
            @NotBlank @Size(max = 40) String provider,
            @Size(max = 500) String apiBaseUrl,
            @NotBlank @Size(max = 200) String model,
            @Size(max = 500) String apiKey) {

        @Override
        public String toString() {
            return "TestTutorConnection[provider=" + provider + ", model=" + model + "]";
        }
    }

    record TestConnectionResult(
            boolean ok, long latencyMs, String model, String replyPreview, String errorMessage) {}
}
