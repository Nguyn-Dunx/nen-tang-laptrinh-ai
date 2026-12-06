package vn.edu.codelearn.platform.learning;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class LearningRepository {

    private static final RowMapper<LearningViews.LessonProgress> PROGRESS =
            (row, index) ->
                    LearningViews.LessonProgress.viewed(
                            row.getString("slug"),
                            row.getObject("last_viewed_at", OffsetDateTime.class),
                            row.getObject("completed_at", OffsetDateTime.class));

    private final JdbcClient jdbc;

    LearningRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    List<LearningViews.LessonProgress> findCourseProgress(long userId, String courseSlug) {
        return jdbc.sql(
                        """
                SELECT published.slug, progress.last_viewed_at, progress.completed_at
                FROM lesson_progress progress
                JOIN published_lesson published ON published.id = progress.lesson_id
                WHERE progress.user_id = :userId AND published.course_slug = :courseSlug
                """)
                .param("userId", userId)
                .param("courseSlug", courseSlug)
                .query(PROGRESS)
                .list();
    }

    Optional<LearningViews.LessonProgress> recordView(
            long userId, String courseSlug, String lessonSlug, boolean complete) {
        return jdbc.sql(
                        """
                WITH target AS (
                    SELECT published.id, published.slug, clock_timestamp() AS viewed_at
                    FROM published_lesson published
                    WHERE published.course_slug = :courseSlug AND published.slug = :lessonSlug
                ), saved AS (
                    INSERT INTO lesson_progress (user_id, lesson_id, last_viewed_at, completed_at)
                    SELECT :userId, target.id, target.viewed_at,
                           CASE WHEN :complete THEN target.viewed_at END
                    FROM target
                    ON CONFLICT (user_id, lesson_id) DO UPDATE
                    SET last_viewed_at = GREATEST(lesson_progress.last_viewed_at, EXCLUDED.last_viewed_at),
                        completed_at = COALESCE(lesson_progress.completed_at, EXCLUDED.completed_at)
                    RETURNING last_viewed_at, completed_at
                )
                SELECT target.slug, saved.last_viewed_at, saved.completed_at FROM target CROSS JOIN saved
                """)
                .param("userId", userId)
                .param("courseSlug", courseSlug)
                .param("lessonSlug", lessonSlug)
                .param("complete", complete)
                .query(PROGRESS)
                .optional();
    }

    Optional<LearningViews.ContinueItem> findContinueItem(long userId) {
        return jdbc.sql(
                        """
                WITH activity AS (
                    SELECT published.course_id, MAX(progress.last_viewed_at) AS last_activity
                    FROM lesson_progress progress
                    JOIN published_lesson published ON published.id = progress.lesson_id
                    WHERE progress.user_id = :userId
                    GROUP BY published.course_id
                )
                SELECT published.course_slug, published.slug, published.title
                FROM published_lesson published
                JOIN activity ON activity.course_id = published.course_id
                LEFT JOIN lesson_progress progress ON progress.lesson_id = published.id
                    AND progress.user_id = :userId
                WHERE progress.completed_at IS NULL
                ORDER BY activity.last_activity DESC, published.course_slug,
                         progress.last_viewed_at DESC NULLS LAST, published.position
                LIMIT 1
                """)
                .param("userId", userId)
                .query(
                        (row, index) ->
                                new LearningViews.ContinueItem(
                                        row.getString("course_slug"),
                                        row.getString("slug"),
                                        row.getString("title")))
                .optional();
    }
}
