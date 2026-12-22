package vn.edu.codelearn.platform.learning;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockHttpSession;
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
            "spring.datasource.password=${TEST_DB_PASSWORD}"
        })
@AutoConfigureMockMvc
@ActiveProfiles("dev")
@Sql("/catalog-fixtures.sql")
@Transactional
class LessonFeedbackIntegrationTest {
    private static final String BASE = "/api/v1/courses/python-co-ban/lessons/";
    private static final String PUBLISHED = BASE + "xin-chao-python/feedback";
    @Autowired private MockMvc mvc;
    @Autowired private JdbcClient jdbc;

    @Test
    void acceptsGuestVotesOnceAndRejectsDrafts() throws Exception {
        var session = new MockHttpSession();
        UUID responseId = UUID.randomUUID();
        mvc.perform(post(PUBLISHED).contentType("application/json").content(body(responseId)))
                .andExpect(status().isForbidden());
        send(session, PUBLISHED, responseId).andExpect(status().isNoContent());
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
    void limitsWritesForAnAnonymousSession() throws Exception {
        var session = new MockHttpSession();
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
        send(new MockHttpSession(), PUBLISHED, UUID.randomUUID()).andExpect(status().isNoContent());
    }

    private ResultActions send(MockHttpSession session, String path, UUID responseId)
            throws Exception {
        return mvc.perform(
                post(path)
                        .session(session)
                        .with(csrf())
                        .contentType("application/json")
                        .content(body(responseId)));
    }

    private String body(UUID responseId) {
        return "{\"responseId\":\"" + responseId + "\",\"helpful\":true}";
    }
}
