package vn.edu.codelearn.platform.learning;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;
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
import tools.jackson.databind.json.JsonMapper;

@EnabledIfEnvironmentVariable(named = "TEST_DB_URL", matches = "jdbc:postgresql:.+")
@SpringBootTest(
        properties = {
            "spring.datasource.url=${TEST_DB_URL}",
            "spring.datasource.username=${TEST_DB_USER}",
            "spring.datasource.password=${TEST_DB_PASSWORD}"
        })
@ActiveProfiles("dev")
@AutoConfigureMockMvc
@Sql("/catalog-fixtures.sql")
@Transactional
class NotebookIntegrationTest {
    private static final String LIST = "/api/v1/me/learning/notebook";
    private static final String ENTRY =
            "/api/v1/me/learning/courses/python-co-ban/lessons/xin-chao-python/notebook";
    private static final String ME = "notes@example.test";
    private static final String AUTHOR = "notes-author@example.test";
    private static final JsonMapper JSON = JsonMapper.builder().build();

    @Autowired private MockMvc mvc;
    @Autowired private JdbcClient jdbc;
    private long id;
    private long authorId;

    @BeforeEach
    void setup() {
        id = account(ME, "LEARNER");
        authorId = account(AUTHOR, "AUTHOR");
    }

    @Test
    void requiresSessionCsrfAndValidInput() throws Exception {
        mvc.perform(get(LIST)).andExpect(status().isUnauthorized());
        mvc.perform(get(ENTRY)).andExpect(status().isUnauthorized());
        mvc.perform(put(ENTRY).with(csrf()).contentType("application/json").content("{}"))
                .andExpect(status().isUnauthorized());
        mvc.perform(put(ENTRY).with(user(ME)).contentType("application/json").content("{}"))
                .andExpect(status().isForbidden());
        for (String query : new String[] {"?page=-1", "?size=0", "?size=21"}) {
            mvc.perform(get(LIST + query).with(user(ME))).andExpect(status().isBadRequest());
        }
        save(true, "x".repeat(4001), null).andExpect(status().isBadRequest());
        save(true, "invalid" + (char) 0, null).andExpect(status().isBadRequest());
        save(true, "🎓".repeat(4000), null).andExpect(status().isOk());
    }

    @Test
    void bookmarksAndNotesAreIndependentAndEmptyEntriesAreDeleted() throws Exception {
        UUID r1 = revision(save(true, "", null));
        UUID r2 = revision(save(true, "private <code>\nsecond line", r1));
        UUID r3 = revision(save(false, "private <code>\nsecond line", r2));
        mvc.perform(get(ENTRY).with(user(ME)))
                .andExpect(header().string("Cache-Control", "no-store"))
                .andExpect(jsonPath("$.bookmarked").value(false))
                .andExpect(jsonPath("$.note").value("private <code>\nsecond line"));
        var list =
                mvc.perform(get(LIST).with(user(ME)))
                        .andExpect(status().isOk())
                        .andExpect(jsonPath("$.items[0].hasNote").value(true))
                        .andExpect(jsonPath("$.items[0].bookmarked").value(false))
                        .andReturn()
                        .getResponse()
                        .getContentAsString();
        assertThat(list).doesNotContain("private", "revision", "userId");
        save(false, "   ", r3).andExpect(status().isOk()).andExpect(jsonPath("$.note").value(""));
        assertThat(
                        jdbc.sql("SELECT count(*) FROM lesson_notebook WHERE user_id=:id")
                                .param("id", id)
                                .query(Long.class)
                                .single())
                .isZero();
    }

    @Test
    void authorHasPersonalNotebookButCannotReadOrModifyLearnerNotes() throws Exception {
        revision(save(true, "LEARNER_PRIVATE", null));
        mvc.perform(get(ENTRY + "?userId=" + id).with(user(AUTHOR).roles("AUTHOR")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.note").value(""));
        mvc.perform(get(LIST).with(user(AUTHOR).roles("AUTHOR")))
                .andExpect(jsonPath("$.totalElements").value(0));
        save(ENTRY, AUTHOR, id, true, "stale session", null)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("NOTEBOOK_ACCOUNT_CHANGED"));
        save(ENTRY, AUTHOR, authorId, false, "AUTHOR_PRIVATE", null).andExpect(status().isOk());
        mvc.perform(get(ENTRY).with(user(ME)))
                .andExpect(jsonPath("$.note").value("LEARNER_PRIVATE"));
    }

    @Test
    void retriesAreIdempotentAndStaleChangesCannotOverwriteANewerVersion() throws Exception {
        UUID first = revision(save(true, "v1", null));
        assertThat(revision(save(true, "v1", null))).isEqualTo(first);
        UUID second = revision(save(true, "v2", first));
        assertThat(second).isNotEqualTo(first);
        save(true, "lost update", null).andExpect(status().isConflict());
        save(false, "", first)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("NOTEBOOK_REVISION_CONFLICT"));
        mvc.perform(get(ENTRY).with(user(ME))).andExpect(jsonPath("$.note").value("v2"));
    }

    @Test
    void pagesOnlyPublishedLessonsAndHidesWithdrawnEntries() throws Exception {
        String draft = ENTRY.replace("xin-chao-python", "draft-child");
        save(draft, ME, id, true, "", null).andExpect(status().isNotFound());
        revision(save(true, "", null));
        revision(save(ENTRY.replace("xin-chao-python", "dieu-kien"), ME, id, false, "note", null));
        mvc.perform(get(LIST + "?size=1&page=99").with(user(ME)))
                .andExpect(jsonPath("$.page").value(1))
                .andExpect(jsonPath("$.totalElements").value(2))
                .andExpect(jsonPath("$.items[0].lessonSlug").value("xin-chao-python"));
        jdbc.sql("UPDATE course SET published_at=NULL WHERE slug='python-co-ban'").update();
        mvc.perform(get(LIST).with(user(ME))).andExpect(jsonPath("$.items").isEmpty());
        mvc.perform(get(ENTRY).with(user(ME))).andExpect(status().isNotFound());
        save(false, "no", null).andExpect(status().isNotFound());
    }

    private long account(String email, String role) {
        return jdbc.sql(
                        "INSERT INTO account (email, password_hash, role) VALUES (:email,'test',:role) RETURNING id")
                .param("email", email)
                .param("role", role)
                .query(Long.class)
                .single();
    }

    private ResultActions save(boolean bookmarked, String note, UUID revision) throws Exception {
        return save(ENTRY, ME, id, bookmarked, note, revision);
    }

    private ResultActions save(
            String path,
            String email,
            long expected,
            boolean bookmarked,
            String note,
            UUID revision)
            throws Exception {
        var input = new NotebookViews.Update(expected, bookmarked, note, revision);
        return mvc.perform(
                put(path)
                        .with(user(email).roles(email.equals(ME) ? "LEARNER" : "AUTHOR"))
                        .with(csrf())
                        .contentType("application/json")
                        .content(JSON.writeValueAsBytes(input)));
    }

    private UUID revision(ResultActions response) throws Exception {
        var body =
                response.andExpect(status().isOk())
                        .andReturn()
                        .getResponse()
                        .getContentAsByteArray();
        return UUID.fromString(JSON.readTree(body).path("revision").asString());
    }
}
