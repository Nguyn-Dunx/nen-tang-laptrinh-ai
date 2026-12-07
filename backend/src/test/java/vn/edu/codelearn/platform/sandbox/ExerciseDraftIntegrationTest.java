package vn.edu.codelearn.platform.sandbox;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest(
        properties = {
            "spring.datasource.url=${TEST_DB_URL}",
            "spring.datasource.username=${TEST_DB_USER}",
            "spring.datasource.password=${TEST_DB_PASSWORD}"
        })
@ActiveProfiles("dev")
@AutoConfigureMockMvc
@Transactional
@EnabledIfEnvironmentVariable(named = "TEST_DB_URL", matches = "jdbc:postgresql:.+")
class ExerciseDraftIntegrationTest {

    private static final String BASE =
            "/api/v1/admin/courses/python-co-ban/lessons/dieu-kien/exercise-drafts";
    private static final String PUBLIC =
            "/api/v1/courses/python-co-ban/lessons/dieu-kien/exercises";
    private final String admin = "exercise-editor-" + UUID.randomUUID() + "@example.test";
    @Autowired private JdbcClient jdbc;
    @Autowired private JsonMapper json;
    @Autowired private MockMvc mvc;

    @BeforeEach
    void adminAccount() {
        jdbc.sql(
                        "INSERT INTO account (email, password_hash, role) VALUES (:email, 'fixture', 'ADMIN')")
                .param("email", admin)
                .update();
    }

    @Test
    void publishesAnImmutableExerciseAndKeepsTestsAndReferencePrivate() throws Exception {
        String title = "Exercise draft QA";
        var created =
                change(post(BASE), content(title, false))
                        .andExpect(status().isCreated())
                        .andReturn();
        long id = json.readTree(created.getResponse().getContentAsString()).path("id").asLong();
        String path = BASE + "/" + id;
        assertThat(created.getResponse().getHeader("Location")).isEqualTo(path);
        assertThat(mvc.perform(get(PUBLIC)).andReturn().getResponse().getContentAsString())
                .doesNotContain(title);
        change(post(path + "/publication"), Map.of("revision", 1))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("EXERCISE_TESTS_REQUIRED"));
        change(put(path), Map.of("revision", 1, "content", content(title, true)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.revision").value(2));
        change(put(path), Map.of("revision", 1, "content", content(title, true)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.currentRevision").value(2));
        var release =
                change(post(path + "/publication"), Map.of("revision", 2))
                        .andExpect(status().isOk())
                        .andReturn();
        long exercise =
                json.readTree(release.getResponse().getContentAsString())
                        .path("exerciseId")
                        .asLong();
        assertPublicExercise(exercise);
        change(post(path + "/publication"), Map.of("revision", 2))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.exerciseId").value(exercise));
        change(put(path), Map.of("revision", 2, "content", content(title, true)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("EXERCISE_DRAFT_PUBLISHED"));
    }

    @Test
    void restrictsDraftsAndRequiresCsrf() throws Exception {
        mvc.perform(get(BASE).with(user("learner@example.test").roles("LEARNER")))
                .andExpect(status().isForbidden());
        mvc.perform(get(BASE).with(user("author@example.test").roles("AUTHOR")))
                .andExpect(status().isForbidden());
        mvc.perform(
                        post(BASE)
                                .with(user(admin).roles("ADMIN"))
                                .contentType("application/json")
                                .content(json.writeValueAsString(content("Blocked", true))))
                .andExpect(status().isForbidden());
    }

    private void assertPublicExercise(long id) throws Exception {
        var result =
                mvc.perform(get("/api/v1/exercises/{id}", id))
                        .andExpect(status().isOk())
                        .andExpect(jsonPath("$.publicTests.length()").value(1))
                        .andExpect(
                                jsonPath("$.publicTests[0].expectedOutput").value("public answer"))
                        .andReturn()
                        .getResponse();
        assertThat(result.getContentAsString()).doesNotContain("SECRET_TEST", "SECRET_SOLUTION");
    }

    private ResultActions change(MockHttpServletRequestBuilder request, Object data)
            throws Exception {
        return mvc.perform(
                request.with(user(admin).roles("ADMIN"))
                        .with(csrf())
                        .contentType("application/json")
                        .content(json.writeValueAsString(data)));
    }

    private Map<String, Object> content(String title, boolean tests) {
        var cases =
                tests
                        ? List.of(
                                Map.of(
                                        "stdin",
                                        "example",
                                        "expectedOutput",
                                        "public answer",
                                        "public",
                                        true,
                                        "weight",
                                        1),
                                Map.of(
                                        "stdin",
                                        "SECRET_TEST",
                                        "expectedOutput",
                                        "hidden",
                                        "public",
                                        false,
                                        "weight",
                                        2))
                        : List.of();
        return Map.of(
                "title",
                title,
                "difficulty",
                "EASY",
                "statementMarkdown",
                "Echo a line.",
                "starterCode",
                "",
                "maxScore",
                100,
                "testCases",
                cases,
                "referenceSolution",
                "# SECRET_SOLUTION");
    }
}
