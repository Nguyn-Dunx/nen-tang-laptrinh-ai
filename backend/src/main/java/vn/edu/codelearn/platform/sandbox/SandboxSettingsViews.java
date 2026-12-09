package vn.edu.codelearn.platform.sandbox;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.List;
import vn.edu.codelearn.platform.common.ConfigAuditRepository;

final class SandboxSettingsViews {

    private SandboxSettingsViews() {}

    enum Category {
        EXECUTION,
        RATE_QUOTA,
        WORKER
    }

    record LimitItem(
            String key,
            long value,
            String unit,
            String label,
            String description,
            Category category,
            long min,
            long max,
            Instant updatedAt) {}

    record Settings(List<LimitItem> limits, List<ConfigAuditRepository.Entry> recentChanges) {}

    record LimitUpdate(@NotBlank String key, @NotNull Long value) {}

    record UpdateSettings(@NotEmpty List<@Valid LimitUpdate> limits) {}
}
