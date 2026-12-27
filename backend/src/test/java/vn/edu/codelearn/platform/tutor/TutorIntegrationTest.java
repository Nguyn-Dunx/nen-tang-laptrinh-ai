package vn.edu.codelearn.platform.tutor;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

@EnabledIfEnvironmentVariable(named = "TEST_DB_URL", matches = "jdbc:postgresql:.+")
@SpringBootTest(
        properties = {
            "spring.datasource.url=${TEST_DB_URL}",
            "spring.datasource.username=${TEST_DB_USER}",
            "spring.datasource.password=${TEST_DB_PASSWORD}",
            "app.auth.require-verified-email=true",
            "app.tutor.max-per-minute=20",
            "app.tutor.max-per-user-day=2"
        })
@ActiveProfiles("dev")
@AutoConfigureMockMvc
class TutorIntegrationTest {

    private static final String HINTS = "/api/v1/tutor/hints";
    private static final TutorProvider.Hint ANSWER =
            new TutorProvider.Hint("Hãy so sánh với ngưỡng.", 20, 12);

    private final String learner = "tutor-" + UUID.randomUUID() + "@example.test";
    private long ownerId;
    private long exerciseId;

    @Autowired private MockMvc mvc;
    @Autowired private JdbcClient jdbc;
    @MockitoBean private TutorProvider provider;

    @BeforeEach
    void fixtures() {
        ownerId = insertAccount(learner);
        exerciseId =
                jdbc.sql(
                                """
                SELECT exercise.id FROM exercise JOIN published_lesson lesson ON lesson.id = exercise.lesson_id
                WHERE lesson.course_slug = 'python-co-ban' AND lesson.slug = 'dieu-kien'
                ORDER BY exercise.id LIMIT 1
                """)
                        .query(Long.class)
                        .single();
    }

    @Test
    void derivesTierAndContextFromOwnedFinalAttempts() throws Exception {
        long outsider = insertAccount("other-" + learner);
        insertWrongAttempts(outsider, 6);
        insertWrongAttempts(ownerId, 2);
        insertInfrastructureFailure(ownerId);
        when(provider.generate(any(), anyString())).thenReturn(ANSWER);
        hint(learner, "dieu-kien", "Điều kiện là gì? email=private@example.test")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hintLevel").value(2));
        var context = ArgumentCaptor.forClass(TutorContextReader.Context.class);
        var question = ArgumentCaptor.forClass(String.class);
        verify(provider).generate(context.capture(), question.capture());
        assertThat(context.getValue().latestVerdict()).isEqualTo("WRONG_ANSWER");
        assertThat(context.getValue().lessonExcerpt()).isNotBlank().doesNotContain("```");
        assertThat(context.getValue().exercise().title()).isEqualTo("Qua ngưỡng điểm");
        assertThat(question.getValue()).contains("[email]").doesNotContain("private@example.test");
        assertThat(context.getValue().toString()).doesNotContain("PRIVATE-LEARNER-SOURCE");
    }

    @Test
    void advancesFromFirstHintToThirdAfterFourIncorrectGrades() throws Exception {
        when(provider.generate(any(), anyString())).thenReturn(ANSWER);
        hint(learner, "dieu-kien", "Bắt đầu ở đâu?")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hintLevel").value(1));
        insertWrongAttempts(ownerId, 4);
        hint(learner, "dieu-kien", "Gợi ý thêm")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hintLevel").value(3));
    }

    @Test
    void stripsSensitiveLinesAndMultilineKeysFromTutorInput() {
        String text =
                "if a > 0:\napi_key = 'example'\n-----BEGIN PRIVATE KEY-----\nprivate-data\n-----END PRIVATE KEY-----\nprint(a)";
        assertThat(TutorText.redact(text)).isEqualTo("if a > 0:\n[redacted]\n[redacted]\nprint(a)");
    }

    @Test
    void refundsDailyQuotaForProviderFailureOnly() throws Exception {
        when(provider.generate(any(), anyString()))
                .thenThrow(new TutorProvider.Unavailable())
                .thenReturn(ANSWER);
        hint(learner, "dieu-kien", "Tại sao sai?")
                .andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.code").value("TUTOR_PROVIDER_UNAVAILABLE"));
        hint(learner, "dieu-kien", "Tại sao sai?").andExpect(status().isOk());
        hint(learner, "dieu-kien", "Tại sao sai?").andExpect(status().isOk());
        hint(learner, "dieu-kien", "Tại sao sai?")
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.code").value("TUTOR_QUOTA_EXCEEDED"));
    }

    @Test
    void rejectsCrossLessonExerciseAndUnverifiedUsersBeforeCallingProvider() throws Exception {
        hint(learner, "vong-lap", "Hỏi")
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("EXERCISE_NOT_FOUND"));
        hint(learner, "lesson-not-visible", "Hỏi")
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("LESSON_NOT_FOUND"));
        jdbc.sql("UPDATE account SET email_verified_at = NULL WHERE id = :id")
                .param("id", ownerId)
                .update();
        hint(learner, "dieu-kien", "Hỏi")
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("EMAIL_VERIFICATION_REQUIRED"));
        verifyNoInteractions(provider);
    }

    @Test
    void requiresCsrfAndAuthentication() throws Exception {
        String body = requestBody("dieu-kien", "Hỏi");
        mvc.perform(post(HINTS).with(user(learner)).contentType("application/json").content(body))
                .andExpect(status().isForbidden());
        mvc.perform(post(HINTS).with(csrf()).contentType("application/json").content(body))
                .andExpect(status().isUnauthorized());
        verifyNoInteractions(provider);
    }

    @Test
    @Transactional
    void protectsAuthorSolutionUntilSixOwnedIncorrectGrades() throws Exception {
        String outsider = "other-" + learner;
        insertWrongAttempts(insertAccount(outsider), 6);
        String url = "/api/v1/exercises/" + exerciseId + "/solution";
        mvc.perform(get(url)).andExpect(status().isUnauthorized());
        insertWrongAttempts(ownerId, 5);
        insertInfrastructureFailure(ownerId);
        mvc.perform(get(url).with(user(learner)))
                .andExpect(status().isLocked())
                .andExpect(jsonPath("$.code").value("SOLUTION_LOCKED"))
                .andExpect(jsonPath("$.sourceCode").doesNotExist());
        insertWrongAttempts(ownerId, 1);
        mvc.perform(get(url).with(user(learner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.language").value("python"));
        verifyNoInteractions(provider);
    }

    @Test
    @Transactional
    void unlocksAfterAcceptedAndStillChecksPublication() throws Exception {
        jdbc.sql(
                        """
                INSERT INTO submission (user_id, exercise_id, language, source_code, status, verdict)
                VALUES (:user, :exercise, 'python', 'fixture', 'DONE', 'ACCEPTED')
                """)
                .param("user", ownerId)
                .param("exercise", exerciseId)
                .update();
        String url = "/api/v1/exercises/" + exerciseId + "/solution";
        mvc.perform(get(url).with(user(learner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sourceCode").isNotEmpty());
        jdbc.sql(
                        """
                UPDATE lesson SET published_at = NULL
                WHERE id = (SELECT lesson_id FROM exercise WHERE id = :exercise)
                """)
                .param("exercise", exerciseId)
                .update();
        mvc.perform(get(url).with(user(learner))).andExpect(status().isNotFound());
        verifyNoInteractions(provider);
    }

    @Test
    @Transactional
    void recordsTutorInteractionAndAllowsOwnerFeedback() throws Exception {
        when(provider.generate(any(), anyString())).thenReturn(ANSWER);
        String json =
                hint(learner, "dieu-kien", "Giải thích toán tử điều kiện")
                        .andExpect(status().isOk())
                        .andExpect(jsonPath("$.interactionId").isNumber())
                        .andReturn()
                        .getResponse()
                        .getContentAsString();
        long interactionId = Long.parseLong(json.replaceAll(".*\"interactionId\":(\\d+).*", "$1"));
        String outsider = "other-" + learner;
        insertAccount(outsider);
        String feedbackUrl = "/api/v1/tutor/interactions/" + interactionId + "/feedback";
        sendFeedback(feedbackUrl, outsider, "HELPFUL").andExpect(status().isNotFound());
        sendFeedback(feedbackUrl, learner, "HELPFUL")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.feedback").value("HELPFUL"));
        sendFeedback(feedbackUrl, learner, "NOT_HELPFUL")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.feedback").value("NOT_HELPFUL"));
        assertThat(
                        jdbc.sql("SELECT feedback FROM tutor_interaction WHERE id = :id")
                                .param("id", interactionId)
                                .query(String.class)
                                .single())
                .isEqualTo("NOT_HELPFUL");
    }

    private ResultActions sendFeedback(String url, String email, String rating) throws Exception {
        return mvc.perform(
                put(url).with(user(email))
                        .with(csrf())
                        .contentType("application/json")
                        .content("{\"feedback\":\"" + rating + "\"}"));
    }

    private long insertAccount(String email) {
        return jdbc.sql(
                        """
                INSERT INTO account (email, password_hash, role, email_verified_at)
                VALUES (:email, 'test-only', 'LEARNER', CURRENT_TIMESTAMP)
                RETURNING id
                """)
                .param("email", email)
                .query(Long.class)
                .single();
    }

    private void insertWrongAttempts(long userId, int count) {
        jdbc.sql(
                        """
                INSERT INTO submission (user_id, exercise_id, language, source_code, status, verdict)
                SELECT :userId, :exerciseId, 'python', 'PRIVATE-LEARNER-SOURCE', 'DONE', 'WRONG_ANSWER'
                FROM generate_series(1, :count)
                """)
                .param("userId", userId)
                .param("exerciseId", exerciseId)
                .param("count", count)
                .update();
    }

    private void insertInfrastructureFailure(long userId) {
        jdbc.sql(
                        """
                INSERT INTO submission (user_id, exercise_id, language, source_code, status)
                VALUES (:userId, :exerciseId, 'python', 'fixture', 'FAILED')
                """)
                .param("userId", userId)
                .param("exerciseId", exerciseId)
                .update();
    }

    private ResultActions hint(String email, String lesson, String question) throws Exception {
        return mvc.perform(
                post(HINTS)
                        .with(user(email))
                        .with(csrf())
                        .contentType("application/json")
                        .content(requestBody(lesson, question)));
    }

    private String requestBody(String lesson, String question) {
        return """
                {"courseSlug":"python-co-ban","lessonSlug":"%s","exerciseId":%d,"question":"%s"}
                """
                .formatted(lesson, exerciseId, question);
    }
}
