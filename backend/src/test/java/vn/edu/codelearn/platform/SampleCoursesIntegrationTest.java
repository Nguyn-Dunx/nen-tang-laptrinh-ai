package vn.edu.codelearn.platform;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

@EnabledIfEnvironmentVariable(named = "TEST_DB_URL", matches = "jdbc:postgresql:.+")
class SampleCoursesIntegrationTest {

    @Test
    void addsPublishedCoursesOnceAndKeepsLaterEdits() {
        var dataSource =
                new DriverManagerDataSource(
                        System.getenv("TEST_DB_URL"),
                        System.getenv("TEST_DB_USER"),
                        System.getenv("TEST_DB_PASSWORD"));
        String schema = "sample_courses_" + UUID.randomUUID().toString().replace("-", "");
        dataSource.setSchema(schema);
        var existing = Flyway.configure().dataSource(dataSource).schemas(schema);
        var withCourses =
                Flyway.configure()
                        .dataSource(dataSource)
                        .schemas(schema)
                        .locations(
                                "classpath:db/migration",
                                "classpath:db/demo",
                                "classpath:db/courses")
                        .cleanDisabled(false)
                        .load();
        var jdbc = JdbcClient.create(dataSource);
        try {
            existing.locations("classpath:db/migration", "classpath:db/demo").load().migrate();
            withCourses.migrate();

            assertThat(count(jdbc, "SELECT count(*) FROM course WHERE published_at IS NOT NULL"))
                    .isEqualTo(11);
            assertThat(count(jdbc, "SELECT count(*) FROM published_lesson")).isEqualTo(46);
            assertThat(count(jdbc, "SELECT count(*) FROM lesson_quiz")).isEqualTo(46);
            assertThat(count(jdbc, INVALID_QUESTIONS)).isZero();

            editAndForgetSeeding(jdbc);
            assertThat(withCourses.migrate().migrationsExecuted).isEqualTo(10);

            assertThat(count(jdbc, "SELECT count(*) FROM lesson WHERE title = 'Edited'"))
                    .isEqualTo(1);
            assertThat(count(jdbc, "SELECT count(*) FROM published_lesson")).isEqualTo(45);
            assertThat(count(jdbc, "SELECT count(*) FROM lesson_quiz")).isZero();
        } finally {
            withCourses.clean();
        }
    }

    private static final String INVALID_QUESTIONS =
            """
            SELECT count(*) FROM lesson_quiz, jsonb_array_elements(questions) question
            WHERE (question->>'correctIndex')::int NOT BETWEEN 0
                    AND jsonb_array_length(question->'choices') - 1
                OR question->>'prompt' = '' OR question->>'explanation' = ''
            """;

    private static void editAndForgetSeeding(JdbcClient jdbc) {
        jdbc.sql("UPDATE lesson SET title = 'Edited' WHERE slug = 'luu-thay-doi'").update();
        jdbc.sql("DELETE FROM lesson_quiz").update();
        jdbc.sql("DELETE FROM lesson WHERE slug = 'xu-ly-xung-dot'").update();
        jdbc.sql("DELETE FROM flyway_schema_history WHERE description LIKE 'sample course%'")
                .update();
    }

    private static long count(JdbcClient jdbc, String sql) {
        return jdbc.sql(sql).query(Long.class).single();
    }
}
