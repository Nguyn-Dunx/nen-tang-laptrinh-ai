package vn.edu.codelearn.platform.learning;

import java.time.OffsetDateTime;

record LearningAchievement(Code code, OffsetDateTime earnedAt) {
    enum Code {
        FIRST_LESSON,
        FIRST_COURSE,
        FIRST_WEEKLY_GOAL
    }
}
