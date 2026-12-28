CREATE TABLE career_stage (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    track varchar(40) NOT NULL CHECK (track ~ '^[a-z]+(-[a-z]+)*$'),
    name varchar(80) NOT NULL,
    level varchar(10) NOT NULL CHECK(level IN ('fresher','junior','middle','senior')),
    title text NOT NULL,
    goal text NOT NULL,
    project text NOT NULL,
    first_check text NOT NULL,
    second_check text NOT NULL,
    lab_id bigint REFERENCES exercise(id),
    UNIQUE(track, level)
);
CREATE TABLE career_skill (
    stage_id bigint NOT NULL REFERENCES career_stage(id) ON DELETE CASCADE,
    position smallint NOT NULL CHECK(position > 0),
    lesson_id bigint NOT NULL REFERENCES lesson(id),
    description text NOT NULL,
    PRIMARY KEY (stage_id, position),
    UNIQUE(stage_id, lesson_id)
);
CREATE TABLE career_check (
    user_id bigint NOT NULL REFERENCES account(id) ON DELETE CASCADE,
    stage_id bigint NOT NULL REFERENCES career_stage(id) ON DELETE CASCADE,
    item smallint NOT NULL CHECK(item IN (0,1)),
    PRIMARY KEY (user_id, stage_id, item)
);
