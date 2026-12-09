package vn.edu.codelearn.platform.tutor;

import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/settings/tutor")
class TutorAdminController {

    private final TutorConfigService configs;

    TutorAdminController(TutorConfigService configs) {
        this.configs = configs;
    }

    @GetMapping
    TutorAdminViews.Settings read() {
        return configs.getAdminSettings();
    }

    @PutMapping
    TutorAdminViews.Settings update(@Valid @RequestBody TutorAdminViews.UpdateSettings input) {
        return configs.updateSettings(input);
    }

    @PostMapping("/test")
    TutorAdminViews.TestConnectionResult test(
            @Valid @RequestBody TutorAdminViews.TestConnectionRequest input) {
        return configs.testConnection(input);
    }
}
