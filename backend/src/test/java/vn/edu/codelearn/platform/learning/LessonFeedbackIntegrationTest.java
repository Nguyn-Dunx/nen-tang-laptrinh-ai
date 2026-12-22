package vn.edu.codelearn.platform.learning;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import jakarta.servlet.http.Cookie;
import java.util.UUID;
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
            "app.cors.allowed-origins=http://127.0.0.1:13000"
        })
@AutoConfigureMockMvc
@ActiveProfiles("dev")
@Sql("/catalog-fixtures.sql")
@Transactional
class LessonFeedbackIntegrationTest {
    private static final String BASE = "/api/v1/courses/python-co-ban/lessons/";
    private static final String PUBLISHED = BASE + "xin-chao-python/feedback";
    private static final String FRONTEND = "http://127.0.0.1:13000";
    @Autowired private MockMvc mvc;
    @Autowired private JdbcClient jdbc;

    @Test
    void acceptsGuestVotesOnceAndRejectsDrafts() throws Exception {
        UUID responseId = UUID.randomUUID();
        mvc.perform(post(PUBLISHED).contentType("application/json").content(body(responseId)))
                .andExpect(status().isForbidden());
        Cookie session = openSession(responseId);
        send(session, PUBLISHED, responseId).andExpect(status().isNoContent());
        send(session, BASE + "draft-child/feedback", UUID.randomUUID())
                .andExpect(status().isNotFound());
        assertThat(
                        jdbc.sql("SELECT COUNT(*) FROM lesson_feedback WHERE response_id = :id")
                                .param("id", responseId)
                                .query(Integer.class)
                                .single())
                .isEqualTo(1);
    }

    @Test
    void acceptsBrowserPreflightForTheConfiguredFrontend() throws Exception {
        mvc.perform(
                        options(PUBLISHED)
                                .header("Origin", FRONTEND)
                                .header("Access-Control-Request-Method", "POST")
                                .header(
                                        "Access-Control-Request-Headers",
                                        "Content-Type, X-CSRF-TOKEN"))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", FRONTEND))
                .andExpect(header().string("Access-Control-Allow-Credentials", "true"));
    }

    @Test
    void limitsWritesForAnAnonymousSession() throws Exception {
        Cookie session = openSession(UUID.randomUUID());
        boolean limited = false;
        for (int attempt = 0; attempt < 13 && !limited; attempt++) {
            int response =
                    send(session, PUBLISHED, UUID.randomUUID())
                            .andReturn()
                            .getResponse()
                            .getStatus();
            assertThat(response).isIn(204, 429);
            limited = response == 429;
        }
        assertThat(limited).isTrue();
        send(null, PUBLISHED, UUID.randomUUID()).andExpect(status().isNoContent());
    }

    private Cookie openSession(UUID responseId) throws Exception {
        Cookie cookie =
                send(null, PUBLISHED, responseId)
                        .andExpect(status().isNoContent())
                        .andReturn()
                        .getResponse()
                        .getCookie("SESSION");
        assertThat(cookie).isNotNull();
        return cookie;
    }

    private ResultActions send(Cookie session, String path, UUID responseId) throws Exception {
        var request =
                post(path).with(csrf()).contentType("application/json").content(body(responseId));
        if (session != null) request.cookie(session);
        return mvc.perform(request);
    }

    private String body(UUID responseId) {
        return "{\"responseId\":\"" + responseId + "\",\"helpful\":true}";
    }
}
