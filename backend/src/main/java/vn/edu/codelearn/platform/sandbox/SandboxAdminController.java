package vn.edu.codelearn.platform.sandbox;

import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/settings/sandbox")
class SandboxAdminController {

    private final SandboxSettingsService settings;

    SandboxAdminController(SandboxSettingsService settings) {
        this.settings = settings;
    }

    @GetMapping
    SandboxSettingsViews.Settings read() {
        return settings.read();
    }

    @PutMapping
    SandboxSettingsViews.Settings update(
            @Valid @RequestBody SandboxSettingsViews.UpdateSettings input) {
        return settings.update(input);
    }
}
