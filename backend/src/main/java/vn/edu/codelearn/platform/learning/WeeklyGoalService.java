package vn.edu.codelearn.platform.learning;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.codelearn.platform.identity.CurrentUser;

@Service
class WeeklyGoalService {
    private final CurrentUser current;
    private final WeeklyGoalRepository goals;

    WeeklyGoalService(CurrentUser current, WeeklyGoalRepository goals) {
        this.current = current;
        this.goals = goals;
    }

    WeeklyGoal read() {
        return goals.read(current.id());
    }

    @Transactional
    WeeklyGoal save(WeeklyGoal.Update update) {
        long userId = current.id();
        goals.save(userId, update.daysPerWeek());
        return goals.read(userId);
    }
}
