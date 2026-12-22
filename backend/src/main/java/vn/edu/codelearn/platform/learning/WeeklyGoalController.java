package vn.edu.codelearn.platform.learning;

import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/me/learning/weekly-goal")
class WeeklyGoalController {
    private final WeeklyGoalService goals;

    WeeklyGoalController(WeeklyGoalService goals) {
        this.goals = goals;
    }

    @GetMapping
    ResponseEntity<WeeklyGoal> read() {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(goals.read());
    }

    @PutMapping
    ResponseEntity<WeeklyGoal> save(@Valid @RequestBody WeeklyGoal.Update input) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(goals.save(input));
    }
}
