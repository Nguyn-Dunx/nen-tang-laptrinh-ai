package vn.edu.codelearn.platform.learning;

import java.util.List;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
class AchievementController {
    private final AchievementService achievements;

    AchievementController(AchievementService achievements) {
        this.achievements = achievements;
    }

    @GetMapping("/api/v1/me/learning/achievements")
    ResponseEntity<List<LearningAchievement>> list() {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(achievements.list());
    }
}
