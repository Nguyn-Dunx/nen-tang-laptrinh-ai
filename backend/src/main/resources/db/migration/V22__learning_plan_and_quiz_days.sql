CREATE TABLE learning_plan (
    user_id bigint PRIMARY KEY REFERENCES account(id) ON DELETE CASCADE,
    course_id bigint NOT NULL REFERENCES course(id) ON DELETE CASCADE,
    experience text NOT NULL CHECK (experience IN ('NEW', 'FAMILIAR')),
    focus text NOT NULL CHECK (focus IN ('LEARN', 'PRACTICE'))
);

-- Older quiz results retain only the most recent attempt.
CREATE TABLE quiz_study_day (
    user_id bigint NOT NULL REFERENCES account(id) ON DELETE CASCADE,
    day date NOT NULL,
    lesson_id bigint NOT NULL REFERENCES lesson(id) ON DELETE CASCADE,
    PRIMARY KEY (user_id, day, lesson_id)
);

INSERT INTO quiz_study_day (user_id, day, lesson_id)
SELECT DISTINCT r.user_id, (r.submitted_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date, q.lesson_id
FROM lesson_quiz_result r JOIN lesson_quiz q ON q.id = r.quiz_id;
