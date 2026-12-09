package vn.edu.codelearn.platform.analytics;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Validated
@RestController
@RequestMapping("/api/v1/admin/analytics")
class AnalyticsAdminController {

    private final AnalyticsService analytics;

    AnalyticsAdminController(AnalyticsService analytics) {
        this.analytics = analytics;
    }

    @GetMapping
    AnalyticsViews.Overview overview(@RequestParam(defaultValue = "30") @Min(1) @Max(90) int days) {
        return analytics.overview(days);
    }
}
