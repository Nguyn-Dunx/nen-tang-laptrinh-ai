package vn.edu.codelearn.platform.sandbox;

import java.time.OffsetDateTime;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.json.JsonMapper;
import vn.edu.codelearn.platform.sandbox.ExerciseDraftViews.Content;
import vn.edu.codelearn.platform.sandbox.ExerciseDraftViews.Draft;
import vn.edu.codelearn.platform.sandbox.ExerciseDraftViews.Item;
import vn.edu.codelearn.platform.sandbox.ExerciseDraftViews.Page;

@Repository
class ExerciseDraftRepository {

    private final JdbcClient jdbc;
    private final JsonMapper json;

    ExerciseDraftRepository(JdbcClient jdbc, JsonMapper json) {
        this.jdbc = jdbc;
        this.json = json;
    }

    Optional<Long> lessonId(String course, String lesson) {
        return jdbc.sql(
                        """
                SELECT lesson.id FROM lesson JOIN course ON course.id = lesson.course_id
                WHERE course.slug = :course AND lesson.slug = :lesson
                """)
                .param("course", course)
                .param("lesson", lesson)
                .query(Long.class)
                .optional();
    }

    Page list(long lessonId, int page, int size) {
        var items =
                jdbc.sql(
                                """
                SELECT id, revision, document->>'title' AS title, exercise_id, published_at
                FROM exercise_draft WHERE lesson_id = :lesson ORDER BY id DESC
                LIMIT :size OFFSET :offset
                """)
                        .param("lesson", lessonId)
                        .param("size", size)
                        .param("offset", (long) page * size)
                        .query(
                                (row, index) ->
                                        new Item(
                                                row.getLong("id"),
                                                row.getLong("revision"),
                                                row.getString("title"),
                                                row.getObject("exercise_id", Long.class),
                                                row.getObject(
                                                        "published_at", OffsetDateTime.class)))
                        .list();
        long total =
                jdbc.sql("SELECT count(*) FROM exercise_draft WHERE lesson_id = :lesson")
                        .param("lesson", lessonId)
                        .query(Long.class)
                        .single();
        return new Page(items, page, size, total);
    }

    Optional<Draft> find(long lessonId, long id, boolean lock) {
        return jdbc.sql(
                        """
                SELECT id, revision, exercise_id, published_at, document
                FROM exercise_draft WHERE lesson_id = :lesson AND id = :id
                """
                                + (lock ? " FOR UPDATE" : ""))
                .param("lesson", lessonId)
                .param("id", id)
                .query(
                        (row, index) ->
                                new Draft(
                                        row.getLong("id"),
                                        row.getLong("revision"),
                                        row.getObject("exercise_id", Long.class),
                                        row.getObject("published_at", OffsetDateTime.class),
                                        json.readValue(row.getString("document"), Content.class)))
                .optional();
    }

    long insert(long lessonId, long admin, Content content) {
        return jdbc.sql(
                        """
                INSERT INTO exercise_draft (lesson_id, created_by, document)
                VALUES (:lesson, :admin, CAST(:document AS jsonb)) RETURNING id
                """)
                .param("lesson", lessonId)
                .param("admin", admin)
                .param("document", json.writeValueAsString(content))
                .query(Long.class)
                .single();
    }

    void revise(long id, Content content) {
        jdbc.sql(
                        """
                UPDATE exercise_draft SET document = CAST(:document AS jsonb), revision = revision + 1,
                    updated_at = clock_timestamp() WHERE id = :id
                """)
                .param("id", id)
                .param("document", json.writeValueAsString(content))
                .update();
    }

    long materialize(long lessonId, Content content) {
        return jdbc.sql(
                        """
                INSERT INTO exercise (lesson_id, title, language, difficulty, statement_md, starter_code,
                    grading_type, max_score)
                VALUES (:lesson, :title, 'python', :difficulty, :statement, :starter, 'OUTPUT_MATCH', :score)
                RETURNING id
                """)
                .param("lesson", lessonId)
                .param("title", content.title().strip())
                .param("difficulty", content.difficulty().name())
                .param("statement", content.statementMarkdown())
                .param("starter", content.starterCode())
                .param("score", content.maxScore())
                .query(Long.class)
                .single();
    }

    void addCases(long exerciseId, Content content) {
        int position = 0;
        for (var test : content.testCases()) {
            jdbc.sql(
                            """
                    INSERT INTO test_case (exercise_id, position, stdin, expected_output, is_public, weight)
                    VALUES (:exercise, :position, :stdin, :expected, :public, :weight)
                    """)
                    .param("exercise", exerciseId)
                    .param("position", ++position)
                    .param("stdin", test.stdin())
                    .param("expected", test.expectedOutput())
                    .param("public", test.isPublic())
                    .param("weight", test.weight())
                    .update();
        }
        if (content.referenceSolution() != null && !content.referenceSolution().isBlank()) {
            jdbc.sql(
                            """
                    INSERT INTO exercise_reference_solution (exercise_id, language, source_code)
                    VALUES (:exercise, 'python', :source)
                    """)
                    .param("exercise", exerciseId)
                    .param("source", content.referenceSolution())
                    .update();
        }
    }

    void markPublished(long id, long exerciseId, long actor) {
        jdbc.sql(
                        """
                UPDATE exercise_draft SET exercise_id = :exercise, published_by = :actor,
                    published_at = clock_timestamp(), updated_at = clock_timestamp() WHERE id = :id
                """)
                .param("id", id)
                .param("exercise", exerciseId)
                .param("actor", actor)
                .update();
    }
}
