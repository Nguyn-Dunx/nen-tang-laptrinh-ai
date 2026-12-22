package vn.edu.codelearn.platform.learning;

import java.util.List;
import org.springframework.stereotype.Service;
import vn.edu.codelearn.platform.identity.CurrentUser;

@Service
class AchievementService {
    private final CurrentUser current;
    private final AchievementRepository achievements;

    AchievementService(CurrentUser current, AchievementRepository achievements) {
        this.current = current;
        this.achievements = achievements;
    }

    List<LearningAchievement> list() {
        return achievements.list(current.id());
    }

    void recordCompletion(long userId, String courseSlug) {
        achievements.grant(userId, LearningAchievement.Code.FIRST_LESSON);
        achievements.grantCompletedCourse(userId, courseSlug);
    }

    void recordWeeklyGoal(long userId, WeeklyGoal goal) {
        if (goal.daysPerWeek() > 0 && goal.completedDays() >= goal.daysPerWeek()) {
            achievements.grant(userId, LearningAchievement.Code.FIRST_WEEKLY_GOAL);
        }
    }
}
