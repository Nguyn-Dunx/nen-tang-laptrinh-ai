CREATE TABLE learning_achievement (
    user_id bigint NOT NULL REFERENCES account (id) ON DELETE CASCADE,
    code text NOT NULL CHECK (code IN ('FIRST_LESSON', 'FIRST_COURSE', 'FIRST_WEEKLY_GOAL')),
    earned_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, code)
);

INSERT INTO learning_achievement (user_id, code, earned_at)
SELECT user_id, 'FIRST_LESSON', MIN(completed_at)
FROM lesson_progress
WHERE completed_at IS NOT NULL
GROUP BY user_id;

WITH course_sizes AS (
    SELECT course_id, COUNT(*) AS size FROM published_lesson GROUP BY course_id
), finished_courses AS (
    SELECT progress.user_id, MAX(progress.completed_at) AS finished_at
    FROM lesson_progress progress
    JOIN published_lesson lesson ON lesson.id = progress.lesson_id
    JOIN course_sizes size ON size.course_id = lesson.course_id
    WHERE progress.completed_at IS NOT NULL
    GROUP BY progress.user_id, lesson.course_id, size.size
    HAVING COUNT(*) = size.size
)
INSERT INTO learning_achievement (user_id, code, earned_at)
SELECT user_id, 'FIRST_COURSE', MIN(finished_at) FROM finished_courses GROUP BY user_id;
