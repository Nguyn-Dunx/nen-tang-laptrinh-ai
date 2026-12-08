package vn.edu.codelearn.platform.content;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest(
        properties = {
            "spring.datasource.url=${TEST_DB_URL}",
            "spring.datasource.username=${TEST_DB_USER}",
            "spring.datasource.password=${TEST_DB_PASSWORD}"
        })
@AutoConfigureMockMvc
@ActiveProfiles("dev")
@Transactional
@EnabledIfEnvironmentVariable(named = "TEST_DB_URL", matches = "jdbc:postgresql:.+")
class EditorialWorkflowIntegrationTest {

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final String AUTHOR = "/api/v1/author";
    private static final String REVIEW = "/api/v1/admin/reviews/";

    @Autowired private JdbcClient jdbc;
    @Autowired private MockMvc mvc;

    private final String suffix = UUID.randomUUID().toString().substring(0, 8);
    private final String slug = "editorial-" + suffix;
    private Staff admin;
    private Staff author;
    private Staff other;
    private Staff learner;
    private long courseId;

    @BeforeEach
    void fixtures() {
        admin = account("admin-" + suffix, "ADMIN");
        author = account("author-" + suffix, "AUTHOR");
        other = account("other-" + suffix, "AUTHOR");
        learner = account("learner-" + suffix, "LEARNER");
        courseId =
                jdbc.sql(
                                """
                INSERT INTO course (slug, title, summary, published_at)
                VALUES (:slug, 'Editor QA', 'Course', now()) RETURNING id
                """)
                        .param("slug", slug)
                        .query(Long.class)
                        .single();
        jdbc.sql(
                        """
                INSERT INTO lesson (course_id, slug, title, position, body_markdown, published_at)
                VALUES (:id, 'intro', 'Published intro', 1, 'Base lesson', now())
                """)
                .param("id", courseId)
                .update();
    }

    @Test
    void usesAssignmentAndOwnershipAndRejectsMissingCsrf() throws Exception {
        mvc.perform(get(AUTHOR + "/courses")).andExpect(status().isUnauthorized());
        read(AUTHOR + "/courses", learner).andExpect(status().isForbidden());
        read(AUTHOR + "/courses", author).andExpect(jsonPath("$.totalElements").value(0));
        mutate(put(assignment(author)), admin, null).andExpect(status().isNoContent());
        mutate(put(assignment(other)), admin, null).andExpect(status().isNoContent());
        mutate(put(assignment(learner)), admin, null).andExpect(status().isNotFound());
        mvc.perform(
                        post(drafts())
                                .with(user(author.email()).roles("AUTHOR"))
                                .contentType("application/json")
                                .content("{}"))
                .andExpect(status().isForbidden());
        long draft = createDraft();
        read(draftPath(draft), other).andExpect(status().isNotFound());
        mutate(put(draftPath(draft)), other, edit(1, "Other draft"))
                .andExpect(status().isNotFound());
        read(drafts(), other).andExpect(jsonPath("$.totalElements").value(0));
        read(draftPath(draft), admin).andExpect(status().isOk());
        mutate(delete(assignment(author)), admin, null).andExpect(status().isNoContent());
        read(draftPath(draft), author).andExpect(status().isNotFound());
    }

    @Test
    void takesSnapshotsAndKeepsLiveBodyUntilNextApprovedPublication() throws Exception {
        assignAuthor();
        long draft = createDraft();
        long first = submit(draft, 1);
        read(publicLesson(), null).andExpect(status().isNotFound());
        mutate(post(REVIEW + first + "/publication"), admin, null).andExpect(status().isConflict());
        mutate(post(REVIEW + first + "/decisions"), author, Map.of("decision", "APPROVE"))
                .andExpect(status().isForbidden());
        approve(first);
        publish(first);

        long lessonId = body(read(draftPath(draft), author)).path("lessonId").asLong();
        mutate(put(draftPath(draft)), author, edit(1, "Revised body")).andExpect(status().isOk());
        mutate(put(draftPath(draft)), author, edit(1, "Stale draft"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("DRAFT_REVISION_CONFLICT"))
                .andExpect(jsonPath("$.currentRevision").value(2));
        long second = submit(draft, 2);
        read("/api/v1/admin/review-queue?status=IN_REVIEW&courseId=" + courseId, admin)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].id").value(second))
                .andExpect(jsonPath("$.items[0].authorEmail").value(author.email()));
        assertPublicBody("First draft");
        read(REVIEW + second, admin)
                .andExpect(jsonPath("$.review.authorEmail").value(author.email()))
                .andExpect(jsonPath("$.publicLesson.id").value(lessonId))
                .andExpect(jsonPath("$.bodyMarkdown").value("Revised body"));
        approve(second);
        publish(second);
        assertPublicBody("Revised body");
        read(draftPath(draft) + "/reviews", author)
                .andExpect(jsonPath("$.totalElements").value(2))
                .andExpect(jsonPath("$.items[0].authorEmail").value(author.email()));
        assertRestore(first, draft, lessonId);
    }

    @Test
    void recordsBothDecisionsAndReopensRevisionAfterBaselineChanges() throws Exception {
        assignAuthor();
        long draft = createDraft();
        long first = submit(draft, 1);
        approve(first);
        publish(first);
        mutate(put(draftPath(draft)), author, edit(1, "Awaiting approval"))
                .andExpect(status().isOk());
        long second = submit(draft, 2);
        approve(second);
        mutate(
                        put("/api/v1/admin/courses/" + slug + "/lessons/review-topic/publication"),
                        admin,
                        Map.of("published", false))
                .andExpect(status().isOk());
        mutate(post(REVIEW + second + "/publication"), admin, null)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CONTENT_TARGET_CHANGED"));

        mutate(post(REVIEW + second + "/decisions"), admin, Map.of("decision", "REQUEST_CHANGES"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("REVIEW_COMMENT_REQUIRED"));
        mutate(
                        post(REVIEW + second + "/decisions"),
                        admin,
                        Map.of("decision", "REQUEST_CHANGES", "comment", "Recheck the live lesson"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CHANGES_REQUESTED"));
        read(REVIEW + second, admin)
                .andExpect(jsonPath("$.decisions[0].status").value("APPROVED"))
                .andExpect(jsonPath("$.decisions[1].status").value("CHANGES_REQUESTED"));
        mutate(put(draftPath(draft)), author, edit(2, "Fixed body"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.revision").value(3));
        long third = submit(draft, 3);
        approve(third);
        publish(third);
        assertPublicBody("Fixed body");
    }

    @Test
    void listsAuthorsForAdminOnlyAndValidatesPaginationParameters() throws Exception {
        mvc.perform(get("/api/v1/admin/authors")).andExpect(status().isUnauthorized());
        read("/api/v1/admin/authors", learner).andExpect(status().isForbidden());
        read("/api/v1/admin/authors", author).andExpect(status().isForbidden());
        read("/api/v1/admin/authors?page=-1", admin).andExpect(status().isBadRequest());
        read("/api/v1/admin/authors?size=0", admin).andExpect(status().isBadRequest());
        read("/api/v1/admin/authors?size=51", admin).andExpect(status().isBadRequest());
        mvc.perform(
                        options("/api/v1/admin/authors")
                                .header(HttpHeaders.ORIGIN, "http://localhost:3000")
                                .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_CREDENTIALS, "true"));
        long total =
                body(read("/api/v1/admin/authors", admin)
                                .andExpect(status().isOk())
                                .andExpect(jsonPath("$.page").value(0))
                                .andExpect(jsonPath("$.size").value(20)))
                        .path("totalElements")
                        .asLong();
        read("/api/v1/admin/authors?query=   ", admin)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(total));
    }

    @Test
    void filtersAndPagesAuthorAccountsCaseInsensitively() throws Exception {
        jdbc.sql("UPDATE account SET email_verified_at = now() WHERE id = :id")
                .param("id", author.id())
                .update();
        Staff third = account("zeta-" + suffix, "AUTHOR");
        Staff underscore = account("under_score-" + suffix, "AUTHOR");
        account("underxscore-" + suffix, "AUTHOR");

        read(
                        "/api/v1/admin/authors?query="
                                + suffix.toUpperCase(Locale.ROOT)
                                + "&page=0&size=2",
                        admin)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.page").value(0))
                .andExpect(jsonPath("$.size").value(2))
                .andExpect(jsonPath("$.totalElements").value(5))
                .andExpect(jsonPath("$.items.length()").value(2))
                .andExpect(jsonPath("$.items[0].id").value(author.id()))
                .andExpect(jsonPath("$.items[0].email").value(author.email()))
                .andExpect(jsonPath("$.items[0].emailVerified").value(true))
                .andExpect(jsonPath("$.items[1].id").value(other.id()))
                .andExpect(jsonPath("$.items[1].emailVerified").value(false));
        read("/api/v1/admin/authors?query=" + suffix + "&page=2&size=2", admin)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].id").value(third.id()));
        read("/api/v1/admin/authors?query=" + suffix + "&page=3&size=2", admin)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(5))
                .andExpect(jsonPath("$.items.length()").value(0));
        read("/api/v1/admin/authors?query=UNDER_SCORE-" + suffix, admin)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.items[0].id").value(underscore.id()));
    }

    private void assertRestore(long review, long draft, long lessonId) throws Exception {
        var result =
                mutate(post(REVIEW + review + "/restorations"), admin, Map.of("revision", 2))
                        .andExpect(status().isCreated())
                        .andExpect(jsonPath("$.revision").value(3))
                        .andExpect(jsonPath("$.authorEmail").value(author.email()))
                        .andExpect(jsonPath("$.restoredFromReviewId").value(review));
        String location = result.andReturn().getResponse().getHeader(HttpHeaders.LOCATION);
        assertThat(location).isEqualTo(REVIEW + body(result).path("id").asLong());
        read(location, admin).andExpect(status().isOk());
        read(draftPath(draft), author).andExpect(jsonPath("$.lessonId").value(lessonId));
        assertPublicBody("First draft");
        read(draftPath(draft) + "/reviews", author).andExpect(jsonPath("$.totalElements").value(3));
    }

    private void assignAuthor() throws Exception {
        mutate(put(assignment(author)), admin, null).andExpect(status().isNoContent());
    }

    private long createDraft() throws Exception {
        var result =
                mutate(
                                post(drafts()),
                                author,
                                Map.of(
                                        "slug",
                                        "review-topic",
                                        "title",
                                        "Editorial",
                                        "bodyMarkdown",
                                        "First draft"))
                        .andExpect(status().isCreated());
        var created = body(result);
        assertThat(created.path("status").asString()).isEqualTo("DRAFT");
        long id = created.path("id").asLong();
        assertThat(result.andReturn().getResponse().getHeader(HttpHeaders.LOCATION))
                .isEqualTo(draftPath(id));
        return id;
    }

    private long submit(long draft, int revision) throws Exception {
        var result =
                mutate(
                                post(draftPath(draft) + "/review-submissions"),
                                author,
                                Map.of("revision", revision))
                        .andExpect(status().isCreated())
                        .andExpect(jsonPath("$.authorEmail").value(author.email()));
        long id = body(result).path("id").asLong();
        String location = result.andReturn().getResponse().getHeader(HttpHeaders.LOCATION);
        assertThat(location).isEqualTo(draftPath(draft) + "/reviews/" + id);
        read(location, author)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(id))
                .andExpect(jsonPath("$.authorEmail").value(author.email()));
        read(location, other).andExpect(status().isNotFound());
        return id;
    }

    private void approve(long review) throws Exception {
        mutate(post(REVIEW + review + "/decisions"), admin, Map.of("decision", "APPROVE"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("APPROVED"))
                .andExpect(jsonPath("$.authorEmail").value(author.email()));
    }

    private void publish(long review) throws Exception {
        mutate(post(REVIEW + review + "/publication"), admin, null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PUBLISHED"))
                .andExpect(jsonPath("$.authorEmail").value(author.email()));
    }

    private void assertPublicBody(String value) throws Exception {
        read(publicLesson(), null)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.bodyMarkdown").value(value));
    }

    private Map<String, Object> edit(int revision, String body) {
        return Map.of("revision", revision, "title", "Editorial", "bodyMarkdown", body);
    }

    private ResultActions read(String url, Staff staff) throws Exception {
        var request = get(url);
        return mvc.perform(
                staff == null ? request : request.with(user(staff.email()).roles(staff.role())));
    }

    private ResultActions mutate(MockHttpServletRequestBuilder request, Staff staff, Object input)
            throws Exception {
        request.with(user(staff.email()).roles(staff.role())).with(csrf());
        if (input != null) {
            request.contentType("application/json").content(JSON.writeValueAsString(input));
        }
        return mvc.perform(request);
    }

    private JsonNode body(ResultActions actions) throws Exception {
        return JSON.readTree(actions.andReturn().getResponse().getContentAsString());
    }

    private Staff account(String label, String role) {
        String email = label + "@example.test";
        long id =
                jdbc.sql(
                                """
                INSERT INTO account (email, password_hash, role) VALUES (:email, 'fixture', :role)
                RETURNING id
                """)
                        .param("email", email)
                        .param("role", role)
                        .query(Long.class)
                        .single();
        return new Staff(id, email, role);
    }

    private String assignment(Staff staff) {
        return "/api/v1/admin/courses/" + slug + "/authors/" + staff.id();
    }

    private String drafts() {
        return AUTHOR + "/courses/" + courseId + "/lesson-drafts";
    }

    private String draftPath(long id) {
        return AUTHOR + "/lesson-drafts/" + id;
    }

    private String publicLesson() {
        return "/api/v1/courses/" + slug + "/lessons/review-topic";
    }

    record Staff(long id, String email, String role) {}
}
