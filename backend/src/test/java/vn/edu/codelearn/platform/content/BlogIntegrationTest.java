package vn.edu.codelearn.platform.content;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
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
import org.springframework.test.web.servlet.MockMvc;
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
@Transactional
class BlogIntegrationTest {
    @Autowired MockMvc mvc;
    @Autowired JdbcClient jdbc;
    static final String DESK = "/api/v1/author/blog";
    static final String ARTICLE =
            """
   {"title":"Demo","summary":"Summary","category":"Web","byline":"EduSky","tags":["HTML"],"markdown":"Hi"}
   """;
    static final String NEW = "{\"slug\":\"blog-test\",\"article\":" + ARTICLE + "}";
    static final String URL = "/api/v1/blog/blog-test";
    static final String ADMIN = "/api/v1/admin/blog/";
    static final String AUTHOR = "blog-author@example.test";
    static final String REVIEWER = "blog-admin@example.test";

    @BeforeEach
    void setup() {
        jdbc.sql(
                        """
      INSERT INTO account(email,password_hash,role,email_verified_at) VALUES
      (?, 'fixture','AUTHOR',now()),(?, 'fixture','ADMIN',now()),('other@example.test','fixture','AUTHOR',now())
      """)
                .params(AUTHOR, REVIEWER)
                .update();
    }

    long create() throws Exception {
        mvc.perform(
                        post(DESK)
                                .with(user(AUTHOR).roles("AUTHOR"))
                                .with(csrf())
                                .contentType("application/json")
                                .content(NEW))
                .andExpect(status().isOk());
        return jdbc.sql("SELECT id FROM blog_post WHERE slug='blog-test'")
                .query(Long.class)
                .single();
    }

    @Test
    void permissionsAndConflicts() throws Exception {
        mvc.perform(get(DESK)).andExpect(status().isUnauthorized());
        mvc.perform(
                        post(DESK)
                                .with(user(AUTHOR).roles("AUTHOR"))
                                .contentType("application/json")
                                .content(NEW))
                .andExpect(status().isForbidden());
        mvc.perform(
                        post(DESK)
                                .with(user(AUTHOR).roles("LEARNER"))
                                .with(csrf())
                                .contentType("application/json")
                                .content(NEW))
                .andExpect(status().isForbidden());
        long id = create();
        mvc.perform(
                        post(DESK)
                                .with(user(AUTHOR).roles("AUTHOR"))
                                .with(csrf())
                                .contentType("application/json")
                                .content(NEW))
                .andExpect(status().isConflict());
        mvc.perform(
                        get(DESK + "/" + id + "/history")
                                .with(user("other@example.test").roles("AUTHOR")))
                .andExpect(status().isNotFound());
        mvc.perform(
                        post(ADMIN + id + "/decision")
                                .with(user(AUTHOR).roles("AUTHOR"))
                                .with(csrf())
                                .contentType("application/json")
                                .content("{\"approve\":true,\"revision\":1}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void independentReviewAndAdminCount() throws Exception {
        String count = ADMIN + "pending-count";
        mvc.perform(get(count).with(user(AUTHOR).roles("AUTHOR")))
                .andExpect(status().isForbidden());
        long before =
                jdbc.sql("SELECT count(*) FROM blog_post WHERE state='REVIEW'")
                        .query(Long.class)
                        .single();
        long id = create();
        submit(id, 1);
        jdbc.sql("UPDATE account SET role='ADMIN' WHERE email=?").param(AUTHOR).update();
        for (boolean approve : new boolean[] {true, false}) {
            mvc.perform(
                            post(ADMIN + id + "/decision")
                                    .with(user(AUTHOR).roles("ADMIN"))
                                    .with(csrf())
                                    .contentType("application/json")
                                    .content(
                                            "{\"approve\":"
                                                    + approve
                                                    + ",\"revision\":2,\"reason\":\"test\"}"))
                    .andExpect(status().isForbidden());
        }
        mvc.perform(get(count).with(user(REVIEWER).roles("ADMIN")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").value(before + 1));
        reject(id, 2, "Needs work").andExpect(status().isOk());
        reject(id, 2, "Again").andExpect(status().isConflict());
        mvc.perform(get(count).with(user(REVIEWER).roles("ADMIN")))
                .andExpect(jsonPath("$").value(before));
    }

    @Test
    void privateUntilApprovedAndSnapshotSurvivesEdits() throws Exception {
        long id = create();
        mvc.perform(get(URL)).andExpect(status().isNotFound());
        submit(id, 1);
        mvc.perform(get(URL)).andExpect(status().isNotFound());
        mvc.perform(
                        post(ADMIN + id + "/decision")
                                .with(user(REVIEWER).roles("ADMIN"))
                                .with(csrf())
                                .contentType("application/json")
                                .content("{\"approve\":true,\"revision\":2}"))
                .andExpect(status().isOk());
        mvc.perform(get(URL))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.article.markdown").value("Hi"));
        edit(id, 2).andExpect(status().isConflict());
        edit(id, 3).andExpect(status().isOk());
        submit(id, 4);
        reject(id, 5, "").andExpect(status().isBadRequest());
        reject(id, 5, "Please revise")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.state").value("DRAFT"));
        mvc.perform(get(URL)).andExpect(jsonPath("$.article.markdown").value("Hi"));
        mvc.perform(get(DESK + "/" + id + "/history").with(user(AUTHOR).roles("AUTHOR")))
                .andExpect(jsonPath("$[0].article.markdown").value("Private"))
                .andExpect(jsonPath("$[0].submittedAt").isNotEmpty())
                .andExpect(jsonPath("$[1].reviewedAt").isNotEmpty())
                .andExpect(
                        jsonPath("$[1].reviewerId")
                                .value(
                                        jdbc.sql("SELECT id FROM account WHERE email=?")
                                                .param(REVIEWER)
                                                .query(Long.class)
                                                .single()))
                .andExpect(jsonPath("$[1].article.markdown").value("Hi"));
    }

    private void submit(long id, int version) throws Exception {
        mvc.perform(
                        post(DESK + "/" + id + "/submit")
                                .with(user(AUTHOR).roles("AUTHOR"))
                                .with(csrf())
                                .contentType("application/json")
                                .content("{\"revision\":" + version + "}"))
                .andExpect(status().isOk());
    }

    private org.springframework.test.web.servlet.ResultActions reject(
            long id, int revision, String reason) throws Exception {
        return mvc.perform(
                post(ADMIN + id + "/decision")
                        .with(user(REVIEWER).roles("ADMIN"))
                        .with(csrf())
                        .contentType("application/json")
                        .content(
                                "{\"approve\":false,\"revision\":"
                                        + revision
                                        + ",\"reason\":\""
                                        + reason
                                        + "\"}"));
    }

    private org.springframework.test.web.servlet.ResultActions edit(long id, int version)
            throws Exception {
        return mvc.perform(
                put(DESK + "/" + id)
                        .with(user(AUTHOR).roles("AUTHOR"))
                        .with(csrf())
                        .contentType("application/json")
                        .content(
                                "{\"revision\":"
                                        + version
                                        + ",\"article\":"
                                        + ARTICLE.replace("Hi", "Private")
                                        + "}"));
    }
}
