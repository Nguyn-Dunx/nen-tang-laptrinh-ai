package vn.edu.codelearn.platform.learning;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.codelearn.platform.common.ApiException;
import vn.edu.codelearn.platform.identity.CurrentUser;

@Service
class CareerDeletion {
    private final CareerEditor editor;
    private final CurrentUser user;
    private final JdbcClient jdbc;

    CareerDeletion(CareerEditor editor, CurrentUser user, JdbcClient jdbc) {
        this.editor = editor;
        this.user = user;
        this.jdbc = jdbc;
    }

    record Request(@Positive int revision, @NotBlank String confirmation) {}

    // Include previous releases and drafts as a learner may have worked on a removed skill.
    private static final String IN_USE =
            """
 WITH stages AS (
 SELECT jsonb_array_elements(document->'stages') AS stage FROM career_version WHERE slug=:slug
 ), skills AS (
 SELECT jsonb_array_elements(stage->'skills') AS skill FROM stages
 ), labs AS (
 SELECT (skill->>'exerciseId')::bigint AS id FROM skills
 UNION SELECT (stage->>'labId')::bigint FROM stages
 ), lessons AS (
 SELECT (skill->>'lessonId')::bigint AS id FROM skills
 UNION SELECT lesson_id FROM exercise JOIN labs USING(id)
 )
 SELECT EXISTS(SELECT FROM career_goal WHERE slug=:slug)
 OR EXISTS(SELECT FROM career_attempt WHERE slug=:slug)
 OR EXISTS(SELECT FROM career_check c JOIN career_stage s ON s.id=c.stage_id WHERE s.track=:slug)
 OR EXISTS(SELECT FROM lesson_progress WHERE lesson_id IN (SELECT id FROM lessons))
 OR EXISTS(SELECT FROM lesson_notebook WHERE lesson_id IN (SELECT id FROM lessons))
 OR EXISTS(SELECT FROM lesson_quiz_result r JOIN lesson_quiz q ON r.quiz_id=q.id
    WHERE q.lesson_id IN (SELECT id FROM lessons))
 OR EXISTS(SELECT FROM submission WHERE exercise_id IN (SELECT id FROM labs))
 OR EXISTS(SELECT FROM trial_run WHERE exercise_id IN (SELECT id FROM labs))
 OR EXISTS(SELECT FROM lesson l JOIN learning_plan p ON l.course_id=p.course_id
    WHERE l.id IN (SELECT id FROM lessons))
 OR EXISTS(SELECT FROM lesson l JOIN course c ON c.id=l.course_id
    JOIN tutor_interaction t ON t.course_slug=c.slug AND t.lesson_slug=l.slug
    WHERE l.id IN (SELECT id FROM lessons))
 """;

    @Transactional
    void purge(String slug, Request input) {
        var actor = user.actor();
        if (!actor.admin()) throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN");
        if (!slug.equals(input.confirmation())) throw CareerDocument.invalid();
        var row = editor.lock(slug, input.revision());
        if (!row.archived()) throw new ApiException(HttpStatus.CONFLICT, "CAREER_ARCHIVE_FIRST");
        jdbc.sql("SELECT id FROM career_stage WHERE track=? ORDER BY id FOR UPDATE")
                .param(slug)
                .query(Long.class)
                .list();
        if (jdbc.sql(IN_USE).param("slug", slug).query(Boolean.class).single())
            throw new ApiException(HttpStatus.CONFLICT, "CAREER_IN_USE");
        jdbc.sql("INSERT INTO career_deletion(slug,revision,actor) VALUES (?,?,?)")
                .params(slug, row.revision(), actor.id())
                .update();
        jdbc.sql("UPDATE career_track SET live=NULL WHERE slug=?").param(slug).update();
        jdbc.sql("DELETE FROM career_stage WHERE track=?").param(slug).update();
        jdbc.sql("DELETE FROM career_version WHERE slug=?").param(slug).update();
        jdbc.sql("DELETE FROM career_track WHERE slug=?").param(slug).update();
    }
}
