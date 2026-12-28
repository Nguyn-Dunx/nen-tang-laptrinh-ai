CREATE TABLE learning_path_choice (
    user_id bigint NOT NULL REFERENCES account(id) ON DELETE CASCADE,
    path_id bigint NOT NULL,
    node_id varchar(80) NOT NULL,
    status text NOT NULL CHECK(status IN ('IN_PROGRESS','SKIPPED')),
    updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    PRIMARY KEY(user_id,path_id,node_id),
    FOREIGN KEY(path_id,node_id) REFERENCES learning_path_node_identity(path_id,node_id)
);
CREATE INDEX learning_path_resume_idx ON learning_path_choice(user_id,updated_at DESC);
ALTER TABLE course ADD COLUMN study_level text
    CHECK(study_level IN ('BEGINNER','INTERMEDIATE','ADVANCED'));
UPDATE course SET study_level='BEGINNER' WHERE slug IN
 ('html-nhap-mon','javascript-can-ban','css-thuc-hanh','web-co-ban','python-co-ban','java-nhap-mon','git-co-ban','sql-nhap-mon','dong-lenh-linux');
UPDATE course SET study_level='INTERMEDIATE' WHERE slug IN
 ('python-xu-ly-du-lieu','thuat-toan-can-ban','http-va-rest-api');
