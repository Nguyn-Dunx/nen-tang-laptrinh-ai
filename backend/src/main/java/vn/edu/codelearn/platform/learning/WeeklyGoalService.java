package vn.edu.codelearn.platform.learning;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.codelearn.platform.identity.CurrentUser;

@Service
class WeeklyGoalService {
    private final CurrentUser current;
    private final WeeklyGoalRepository goals;
    private final AchievementService achievements;

    WeeklyGoalService(
            CurrentUser current, WeeklyGoalRepository goals, AchievementService achievements) {
        this.current = current;
        this.goals = goals;
        this.achievements = achievements;
    }

    WeeklyGoal read() {
        return goals.read(current.id());
    }

    @Transactional
    WeeklyGoal save(WeeklyGoal.Update update) {
        long userId = current.id();
        goals.save(userId, update.daysPerWeek());
        var result = goals.read(userId);
        achievements.recordWeeklyGoal(userId, result);
        return result;
    }
}
