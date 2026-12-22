package vn.edu.codelearn.platform.submission;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

@EnabledIfEnvironmentVariable(named = "TEST_DB_URL", matches = "jdbc:postgresql:.+")
@SpringBootTest(
        properties = {
            "spring.datasource.url=${TEST_DB_URL}",
            "spring.datasource.username=${TEST_DB_USER}",
            "spring.datasource.password=${TEST_DB_PASSWORD}",
            "app.cors.allowed-origins=http://localhost:3000"
        })
@ActiveProfiles("dev")
@AutoConfigureMockMvc
@Sql({"/catalog-fixtures.sql", "/sandbox-fixtures.sql"})
@Transactional
class PracticeReviewIntegrationTest {

    private static final String PATH = "/api/v1/me/learning/practice-review";
    private static final String ME = "review@example.test";
    private static final String OTHER = "sandbox-fixture@example.test";
    private static final String TASK = "sandbox-published-exercise";

    @Autowired private MockMvc mvc;
    @Autowired private JdbcClient jdbc;

    @BeforeEach
    void createLearner() {
        jdbc.sql(
                        "INSERT INTO account (email, password_hash, role) VALUES (:email, 'test', 'LEARNER')")
                .param("email", ME)
                .update();
    }

    @Test
    void requiresSessionAndValidPagination() throws Exception {
        mvc.perform(get(PATH))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHENTICATED"));
        for (String query : new String[] {"?page=-1", "?size=0", "?size=21", "?page=abc"}) {
            read(query).andExpect(status().isBadRequest());
        }
    }

    @Test
    void ignoresOtherUsersUnfinishedAttemptsAndUnpublishedContent() throws Exception {
        submit(OTHER, TASK, "DONE", "WRONG_ANSWER");
        submit(ME, TASK, "FAILED", null);
        submit(ME, TASK, "QUEUED", null);
        submit(ME, TASK, "RUNNING", null);
        submit(ME, "sandbox-draft-lesson-exercise", "DONE", "ACCEPTED");
        submit(ME, "sandbox-draft-course-exercise", "DONE", "TIME_LIMIT");
        read("?userId=1")
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(jsonPath("$.items").isEmpty())
                .andExpect(jsonPath("$.solved").value(0))
                .andExpect(jsonPath("$.needsReview").value(0));
    }

    @Test
    void showsLastGradedVerdictOnlyUntilFirstSuccess() throws Exception {
        submit(ME, TASK, "DONE", "TIME_LIMIT");
        submit(ME, TASK, "DONE", "WRONG_ANSWER");
        submit(OTHER, TASK, "DONE", "ACCEPTED");
        submit(ME, TASK, "FAILED", null);
        var response =
                read("").andExpect(status().isOk())
                        .andExpect(jsonPath("$.needsReview").value(1))
                        .andExpect(jsonPath("$.items.length()").value(1))
                        .andExpect(jsonPath("$.items[0].attempts").value(2))
                        .andExpect(jsonPath("$.items[0].lastVerdict").value("WRONG_ANSWER"))
                        .andExpect(jsonPath("$.items[0].courseSlug").value("python-co-ban"))
                        .andExpect(jsonPath("$.items[0].lessonSlug").value("xin-chao-python"))
                        .andReturn()
                        .getResponse();
        assertThat(response.getContentAsString())
                .doesNotContain("CANARY", "sourceCode", "userId", "testCases");
        submit(ME, TASK, "DONE", "ACCEPTED");
        submit(ME, TASK, "DONE", "RUNTIME_ERROR");
        read("").andExpect(jsonPath("$.solved").value(1))
                .andExpect(jsonPath("$.needsReview").value(0))
                .andExpect(jsonPath("$.items").isEmpty());
    }

    @Test
    void pagesDeterministicallyAndClampsAfterWithdrawal() throws Exception {
        jdbc.sql(
                        """
            INSERT INTO exercise (lesson_id, title, language, difficulty, statement_md,
                                  starter_code, grading_type, max_score)
            SELECT lesson_id, 'review-second', language, difficulty, statement_md,
                   starter_code, grading_type, max_score FROM exercise WHERE title = :task
            """)
                .param("task", TASK)
                .update();
        submit(ME, TASK, "DONE", "TIME_LIMIT");
        submit(ME, "review-second", "DONE", "MEMORY_LIMIT");
        read("?size=1")
                .andExpect(jsonPath("$.needsReview").value(2))
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].title").value("review-second"));
        read("?size=1&page=2147483647")
                .andExpect(jsonPath("$.page").value(1))
                .andExpect(jsonPath("$.items[0].title").value(TASK));
        submit(ME, "review-second", "DONE", "ACCEPTED");
        read("?size=1&page=1")
                .andExpect(jsonPath("$.page").value(0))
                .andExpect(jsonPath("$.items[0].title").value(TASK));
        jdbc.sql("UPDATE course SET published_at = NULL WHERE slug = 'python-co-ban'").update();
        read("?page=1")
                .andExpect(jsonPath("$.page").value(0))
                .andExpect(jsonPath("$.solved").value(0))
                .andExpect(jsonPath("$.items").isEmpty());
    }

    private ResultActions read(String query) throws Exception {
        return mvc.perform(get(PATH + query).with(user(ME).roles("LEARNER")));
    }

    private void submit(String email, String title, String status, String verdict) {
        int inserted =
                jdbc.sql(
                                """
            INSERT INTO submission (user_id, exercise_id, language, source_code, status, verdict)
            SELECT a.id, e.id, 'python', 'CANARY_PRIVATE', :status, :verdict
            FROM account a CROSS JOIN exercise e WHERE a.email = :email AND e.title = :title
            """)
                        .param("email", email)
                        .param("title", title)
                        .param("status", status)
                        .param("verdict", verdict)
                        .update();
        assertThat(inserted).isOne();
    }
}
