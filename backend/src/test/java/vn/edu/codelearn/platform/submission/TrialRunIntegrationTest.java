package vn.edu.codelearn.platform.submission;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

@EnabledIfEnvironmentVariable(named = "TEST_DB_URL", matches = "jdbc:postgresql:.+")
@SpringBootTest(
        properties = {
            "spring.datasource.url=${TEST_DB_URL}",
            "spring.datasource.username=${TEST_DB_USER}",
            "spring.datasource.password=${TEST_DB_PASSWORD}"
        })
@ActiveProfiles("dev")
@AutoConfigureMockMvc
@Sql({"/catalog-fixtures.sql", "/sandbox-fixtures.sql"})
@Transactional
class TrialRunIntegrationTest {

    @Autowired private MockMvc mvc;
    @Autowired private JdbcClient jdbc;
    @Autowired private StringRedisTemplate redis;
    @Autowired private TrialRunRepository trialRuns;

    private String email;
    private long userId;

    @BeforeEach
    void createLearner() {
        email = "trial-" + UUID.randomUUID() + "@example.test";
        userId =
                jdbc.sql(
                                """
                        INSERT INTO account (email, password_hash, role)
                        VALUES (:email, 'test-hash', 'LEARNER')
                        RETURNING id
                        """)
                        .param("email", email)
                        .query(Long.class)
                        .single();
    }

    @AfterEach
    void removeRateLimitKeys() {
        var keys = redis.keys("sandbox:trial-rate:" + userId + ":*");
        if (keys != null && !keys.isEmpty()) {
            redis.delete(keys);
        }
    }

    @Test
    void createsPrivateTrialRunWithoutAddingSubmissionHistory() throws Exception {
        long exerciseId = exerciseId();
        long submissionsBefore = submissionCount();
        long trialRunId = createTrialRun(exerciseId);
        assertPrivateTrialRun(trialRunId, submissionsBefore);
        assertEmptySubmissionHistory(exerciseId);
        assertOtherLearnerCannotRead(trialRunId);
    }

    @Test
    void selectsTheFirstPublicCasesByPositionAndHonorsTheConfiguredLimit() {
        long exerciseId = exerciseId();
        jdbc.sql(
                        """
                INSERT INTO test_case (exercise_id, position, stdin, expected_output, is_public, weight)
                VALUES (:exerciseId, 5, 'hidden fifth', 'secret', false, 1),
                       (:exerciseId, 3, 'public third', 'three', true, 1),
                       (:exerciseId, 4, 'public fourth', 'four', true, 1)
                """)
                .param("exerciseId", exerciseId)
                .update();

        var tests = trialRuns.findPublicTestCases(exerciseId, 2);

        assertThat(tests)
                .extracting(SubmissionViews.WorkerTestCase::position)
                .containsExactly(1, 3);
        assertThat(tests).allMatch(SubmissionViews.WorkerTestCase::isPublic);
    }

    private long createTrialRun(long exerciseId) throws Exception {
        var created =
                mvc.perform(
                                post("/api/v1/exercises/{exerciseId}/trial-runs", exerciseId)
                                        .with(user(email).roles("LEARNER"))
                                        .with(csrf())
                                        .contentType("application/json")
                                        .content(
                                                """
                                                {"language":"python","source_code":"print(input())"}
                                                """))
                        .andExpect(status().isAccepted())
                        .andExpect(header().exists("Location"))
                        .andExpect(jsonPath("$.status").value("QUEUED"))
                        .andReturn();
        return trialRunId(created);
    }

    private void assertPrivateTrialRun(long trialRunId, long submissionsBefore) throws Exception {
        mvc.perform(
                        get("/api/v1/trial-runs/{trialRunId}", trialRunId)
                                .with(user(email).roles("LEARNER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("QUEUED"))
                .andExpect(jsonPath("$.tests").isEmpty())
                .andExpect(jsonPath("$.test_count").value(1));
        assertThat(
                        jdbc.sql("SELECT count(*) FROM submission WHERE user_id = :userId")
                                .param("userId", userId)
                                .query(Long.class)
                                .single())
                .isEqualTo(submissionsBefore);
        assertThat(
                        jdbc.sql("SELECT count(*) FROM trial_run WHERE user_id = :userId")
                                .param("userId", userId)
                                .query(Long.class)
                                .single())
                .isEqualTo(1);
    }

    private void assertEmptySubmissionHistory(long exerciseId) throws Exception {
        mvc.perform(
                        get("/api/v1/exercises/{exerciseId}/submissions", exerciseId)
                                .with(user(email).roles("LEARNER")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items").isEmpty());
    }

    private void assertOtherLearnerCannotRead(long trialRunId) throws Exception {
        String otherEmail = "other-" + UUID.randomUUID() + "@example.test";
        jdbc.sql(
                        """
                INSERT INTO account (email, password_hash, role)
                VALUES (:email, 'test-hash', 'LEARNER')
                """)
                .param("email", otherEmail)
                .update();
        try {
            mvc.perform(
                            get("/api/v1/trial-runs/{trialRunId}", trialRunId)
                                    .with(user(otherEmail).roles("LEARNER")))
                    .andExpect(status().isNotFound())
                    .andExpect(jsonPath("$.code").value("TRIAL_RUN_NOT_FOUND"));
        } finally {
            jdbc.sql("DELETE FROM account WHERE email = :email")
                    .param("email", otherEmail)
                    .update();
        }
    }

    private long exerciseId() {
        return jdbc.sql("SELECT id FROM exercise WHERE title = 'sandbox-published-exercise'")
                .query(Long.class)
                .single();
    }

    private long submissionCount() {
        return jdbc.sql("SELECT count(*) FROM submission WHERE user_id = :userId")
                .param("userId", userId)
                .query(Long.class)
                .single();
    }

    private long trialRunId(MvcResult result) throws Exception {
        var mapper = tools.jackson.databind.json.JsonMapper.builder().build();
        return mapper.readTree(result.getResponse().getContentAsString())
                .path("trial_run_id")
                .asLong();
    }
}
