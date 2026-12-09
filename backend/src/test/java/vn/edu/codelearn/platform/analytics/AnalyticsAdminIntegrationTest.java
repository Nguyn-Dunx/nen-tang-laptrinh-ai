package vn.edu.codelearn.platform.analytics;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

@EnabledIfEnvironmentVariable(named = "TEST_DB_URL", matches = "jdbc:postgresql:.+")
@SpringBootTest(
        properties = {
            "spring.datasource.url=${TEST_DB_URL}",
            "spring.datasource.username=${TEST_DB_USER}",
            "spring.datasource.password=${TEST_DB_PASSWORD}"
        })
@ActiveProfiles("dev")
@AutoConfigureMockMvc
class AnalyticsAdminIntegrationTest {

    private final String suffix = UUID.randomUUID().toString().substring(0, 8);
    private final String adminEmail = "analytics-admin-" + suffix + "@example.test";
    private final String learnerEmail = "analytics-learner-" + suffix + "@example.test";

    @Autowired private MockMvc mvc;
    @Autowired private JdbcClient jdbc;

    @AfterEach
    void cleanup() {
        jdbc.sql(
                        "DELETE FROM tutor_interaction WHERE user_id IN (SELECT id FROM account WHERE email IN (:a, :b))")
                .param("a", adminEmail)
                .param("b", learnerEmail)
                .update();
        jdbc.sql(
                        "DELETE FROM submission WHERE user_id IN (SELECT id FROM account WHERE email IN (:a, :b))")
                .param("a", adminEmail)
                .param("b", learnerEmail)
                .update();
        jdbc.sql("DELETE FROM account WHERE email IN (:a, :b)")
                .param("a", adminEmail)
                .param("b", learnerEmail)
                .update();
    }

    @Test
    void requiresAdminAndComputesSubmissionAndTutorHelpfulnessRates() throws Exception {
        insertAccount(adminEmail, "ADMIN");
        long learnerId = insertAccount(learnerEmail, "LEARNER");
        long exerciseId =
                jdbc.sql("SELECT id FROM exercise ORDER BY id LIMIT 1").query(Long.class).single();

        mvc.perform(get("/api/v1/admin/analytics")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/v1/admin/analytics").with(user(learnerEmail).roles("LEARNER")))
                .andExpect(status().isForbidden());

        jdbc.sql(
                        """
                INSERT INTO submission (user_id, exercise_id, language, source_code, status, verdict)
                VALUES
                    (:user, :exercise, 'python', 'ok', 'DONE', 'ACCEPTED'),
                    (:user, :exercise, 'python', 'bad', 'DONE', 'WRONG_ANSWER')
                """)
                .param("user", learnerId)
                .param("exercise", exerciseId)
                .update();
        jdbc.sql(
                        """
                INSERT INTO tutor_interaction (
                    user_id, course_slug, lesson_slug, exercise_id, hint_level, outcome,
                    input_tokens, output_tokens, latency_ms, feedback, feedback_at
                ) VALUES
                    (:user, 'python-co-ban', 'dieu-kien', :exercise, 1, 'SUCCESS', 100, 40, 250, 'HELPFUL', CURRENT_TIMESTAMP),
                    (:user, 'python-co-ban', 'dieu-kien', :exercise, 2, 'SUCCESS', 120, 60, 350, 'NOT_HELPFUL', CURRENT_TIMESTAMP),
                    (:user, 'python-co-ban', 'dieu-kien', :exercise, 2, 'SUCCESS', 90, 50, 300, 'HELPFUL', CURRENT_TIMESTAMP)
                """)
                .param("user", learnerId)
                .param("exercise", exerciseId)
                .update();

        mvc.perform(get("/api/v1/admin/analytics?days=7").with(user(adminEmail).roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.windowDays").value(7))
                .andExpect(jsonPath("$.submissions.dailyTrend.length()").value(7))
                .andExpect(jsonPath("$.tutor.dailyTrend.length()").value(7))
                .andExpect(jsonPath("$.tutor.hintLevelBreakdown.length()").value(3))
                .andExpect(jsonPath("$.tutor.ratedCount").isNumber())
                .andExpect(jsonPath("$.tutor.helpfulRatePercent").isNumber());
    }

    private long insertAccount(String email, String role) {
        return jdbc.sql(
                        """
                INSERT INTO account (email, password_hash, role, email_verified_at)
                VALUES (:email, 'test-only', :role, CURRENT_TIMESTAMP)
                RETURNING id
                """)
                .param("email", email)
                .param("role", role)
                .query(Long.class)
                .single();
    }
}
