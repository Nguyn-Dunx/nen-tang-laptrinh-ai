package vn.edu.codelearn.platform.learning;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;

record WeeklyGoal(int daysPerWeek, int completedDays, LocalDate weekStart) {
    record Update(@NotNull @Min(0) @Max(7) Integer daysPerWeek) {}
}
