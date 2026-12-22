package vn.edu.codelearn.platform.learning;

import java.time.LocalDate;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class WeeklyGoalRepository {
    private final JdbcClient jdbc;

    WeeklyGoalRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    WeeklyGoal read(long userId) {
        return jdbc.sql(
                        """
                WITH week AS (
                    SELECT date_trunc('week', statement_timestamp() AT TIME ZONE 'Asia/Ho_Chi_Minh') AS start_at
                )
                SELECT COALESCE(goal.days_per_week, 0) AS target,
                       COUNT(DISTINCT (progress.completed_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date) AS days,
                       week.start_at::date AS start_date
                FROM week
                LEFT JOIN weekly_learning_goal goal ON goal.user_id = :userId
                LEFT JOIN lesson_progress progress ON progress.user_id = :userId
                    AND progress.completed_at >= (week.start_at AT TIME ZONE 'Asia/Ho_Chi_Minh')
                    AND progress.completed_at < ((week.start_at + INTERVAL '7 days') AT TIME ZONE 'Asia/Ho_Chi_Minh')
                GROUP BY goal.days_per_week, week.start_at
                """)
                .param("userId", userId)
                .query(
                        (row, index) ->
                                new WeeklyGoal(
                                        row.getInt("target"),
                                        row.getInt("days"),
                                        row.getObject("start_date", LocalDate.class)))
                .single();
    }

    void save(long userId, int daysPerWeek) {
        jdbc.sql(
                        """
                INSERT INTO weekly_learning_goal (user_id, days_per_week) VALUES (:userId, :days)
                ON CONFLICT (user_id) DO UPDATE SET days_per_week = EXCLUDED.days_per_week
                """)
                .param("userId", userId)
                .param("days", daysPerWeek)
                .update();
    }

    int lock(long userId) {
        jdbc.sql(
                        """
                INSERT INTO weekly_learning_goal (user_id, days_per_week) VALUES (:userId, 0)
                ON CONFLICT (user_id) DO NOTHING
                """)
                .param("userId", userId)
                .update();
        return jdbc.sql(
                        "SELECT days_per_week FROM weekly_learning_goal WHERE user_id = :userId FOR UPDATE")
                .param("userId", userId)
                .query(Integer.class)
                .single();
    }
}
