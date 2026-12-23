package vn.edu.codelearn.platform.learning;

import java.time.LocalDate;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class StudyActivity {
    record Day(LocalDate date, int lessons) {}

    record Calendar(int streak, int longest, List<Day> days) {}

    private final JdbcClient jdbc;

    StudyActivity(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    Calendar load(long user, LocalDate today) {
        var days =
                jdbc.sql(
                                """
            WITH activity AS (
              SELECT lesson_id, (completed_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS day
              FROM lesson_progress WHERE user_id=:user AND completed_at IS NOT NULL
              UNION
              SELECT lesson_id, day FROM quiz_study_day WHERE user_id=:user
              UNION
              SELECT e.lesson_id, (s.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
              FROM submission s JOIN exercise e ON e.id=s.exercise_id
              WHERE s.user_id=:user AND s.status='DONE'
            )
            SELECT day,count(*) AS lessons FROM activity
            JOIN published_lesson l ON l.id=activity.lesson_id
            WHERE day<=:today GROUP BY day ORDER BY day
            """)
                        .param("user", user)
                        .param("today", today)
                        .query(
                                (row, i) ->
                                        new Day(
                                                row.getObject("day", LocalDate.class),
                                                row.getInt("lessons")))
                        .list();
        return summarize(days, today);
    }

    static Calendar summarize(List<Day> days, LocalDate today) {
        int longest = 0;
        int streak = 0;
        LocalDate previous = null;
        for (Day day : days) {
            streak = day.date().minusDays(1).equals(previous) ? streak + 1 : 1;
            longest = Math.max(streak, longest);
            previous = day.date();
        }
        if (previous == null || previous.isBefore(today.minusDays(1))) streak = 0;
        LocalDate start = today.minusDays(today.getDayOfWeek().getValue() - 1L).minusWeeks(12);
        return new Calendar(
                streak, longest, days.stream().filter(d -> !d.date().isBefore(start)).toList());
    }
}
