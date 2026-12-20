package vn.edu.codelearn.platform.sandbox;

import static org.assertj.core.api.Assertions.assertThat;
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
@Transactional
class ProposalIntegrationTest {
    private static final String ROOT = "/api/v1/author/proposals";
    private static final String QUEUE = "/api/v1/admin/reviews/proposals";
    private static final String QUIZ =
            "/api/v1/me/learning/courses/python-co-ban/lessons/dieu-kien/quiz";
    private static final String AUTHOR = "creator@example.test";
    private static final String OTHER = "other-creator@example.test";
    private static final String ADMIN = "reviewer@example.test";
    private static final String STUDENT = "reader@example.test";
    private static final String EXERCISE =
            """
        {"exercise":{"title":"QA exercise","difficulty":"EASY","statementMarkdown":"Explain",
        "starterCode":"","referenceSolution":"PRIVATE_REFERENCE","maxScore":50,
        "testCases":[{"stdin":"5","expectedOutput":"PASS","public":true,"weight":2},
        {"stdin":"4","expectedOutput":"SECRET_HIDDEN","public":false,"weight":3}]}}
        """;
    private static final String QUESTIONS =
            """
        {"questions":[{"prompt":"2 + 3","choices":["5","6"],"correctIndex":0,"explanation":"PRIVATE_QUIZ"}]}
        """;
    private static final JsonMapper JSON = JsonMapper.builder().build();
    @Autowired private MockMvc mvc;
    @Autowired private JdbcClient jdbc;
    @Autowired private ProposalChecks checks;
    private long lesson;

    @BeforeEach
    void setup() {
        long admin = account(ADMIN, "ADMIN");
        account(STUDENT, "LEARNER");
        lesson =
                jdbc.sql(
                                "SELECT id FROM published_lesson WHERE course_slug='python-co-ban' AND slug='dieu-kien'")
                        .query(Long.class)
                        .single();
        for (String name : new String[] {AUTHOR, OTHER}) {
            long id = account(name, "AUTHOR");
            jdbc.sql(
                            """
                INSERT INTO course_author_assignment(course_id,author_id,assigned_by)
                SELECT course_id,:author,:admin FROM lesson WHERE id=:id
                """)
                    .param("author", id)
                    .param("admin", admin)
                    .param("id", lesson)
                    .update();
        }
    }

    private long account(String email, String role) {
        return jdbc.sql(
                        "INSERT INTO account(email,password_hash,role) VALUES(:name,'fixture',:role) RETURNING id")
                .param("name", email)
                .param("role", role)
                .query(Long.class)
                .single();
    }

    @Test
    void enforcesRolesOwnerAssignmentAndCsrf() throws Exception {
        mvc.perform(get(ROOT)).andExpect(status().isUnauthorized());
        read(ROOT, STUDENT).andExpect(status().isForbidden());
        read(QUEUE, AUTHOR).andExpect(status().isForbidden());
        mvc.perform(
                        post(ROOT)
                                .with(user(AUTHOR).roles("AUTHOR"))
                                .contentType("application/json")
                                .content("{}"))
                .andExpect(status().isForbidden());
        read(ROOT + "/targets", AUTHOR).andExpect(jsonPath("$.length()").value(6));
        long id = create(EXERCISE);
        read(ROOT + "/" + id, OTHER).andExpect(status().isNotFound());
        read(ROOT, OTHER).andExpect(jsonPath("$.totalElements").value(0));
        read(QUEUE + "/" + id, ADMIN).andExpect(status().isNotFound());
        send(ROOT + "/" + id + "/checks", OTHER, rev(1)).andExpect(status().isNotFound());
        send(QUEUE + "/" + id + "/decisions", AUTHOR, decision(1, "APPROVE", ""))
                .andExpect(status().isForbidden());
        jdbc.sql(
                        "DELETE FROM course_author_assignment WHERE author_id=(SELECT id FROM account WHERE email=:email)")
                .param("email", AUTHOR)
                .update();
        read(ROOT + "/" + id, AUTHOR).andExpect(status().isNotFound());
        send(ROOT, AUTHOR, createBody(EXERCISE)).andExpect(status().isNotFound());
        send(ROOT + "/" + id + "/checks", AUTHOR, rev(1)).andExpect(status().isNotFound());
    }

    @Test
    void verifiesEveryCaseRejectsStaleWorkerAndFreezesReviewedSnapshot() throws Exception {
        long id = create(EXERCISE);
        String path = ROOT + "/" + id;
        send(path + "/submissions", AUTHOR, rev(1)).andExpect(status().isConflict());
        send(path + "/checks", AUTHOR, rev(1)).andExpect(status().isAccepted());
        var first = checks.claim(60).orElseThrow();
        assertThat(first.solution()).isEqualTo("PRIVATE_REFERENCE");
        assertThat(checks.claim(60)).isEmpty();
        jdbc.sql("UPDATE author_proposal SET lease_until=now()-interval '2 seconds' WHERE id=:id")
                .param("id", id)
                .update();
        var retry = checks.claim(60).orElseThrow();
        checks.finish(first, "WRONG_ANSWER");
        checks.finish(retry, "ACCEPTED");
        var hidden = checks.claim(60).orElseThrow();
        assertThat(hidden.expected()).isEqualTo("SECRET_HIDDEN");
        checks.finish(hidden, "ACCEPTED");
        read(path, AUTHOR).andExpect(jsonPath("$.summary.state").value("VERIFIED"));
        send(path + "/submissions", AUTHOR, rev(4)).andExpect(status().isOk());
        edit(id, 5, EXERCISE).andExpect(status().isConflict());
        review(id, 5, "PUBLISH", "").andExpect(status().isConflict());
        review(id, 5, "REQUEST_CHANGES", " ").andExpect(status().isBadRequest());
        review(id, 5, "REQUEST_CHANGES", "Fix example").andExpect(status().isOk());
        edit(id, 5, EXERCISE).andExpect(status().isConflict());
        edit(id, 6, EXERCISE).andExpect(jsonPath("$.summary.state").value("DRAFT"));
        send(path + "/submissions", AUTHOR, rev(7)).andExpect(status().isConflict());
        assertThat(
                        jdbc.sql(
                                        "SELECT snapshot->'exercise'->>'title' FROM proposal_event WHERE proposal_id=:id AND state='IN_REVIEW'")
                                .param("id", id)
                                .query(String.class)
                                .single())
                .isEqualTo("QA exercise");
    }

    @Test
    void revokedAssignmentStopsFurtherCasesAndReleasesTheQueue() throws Exception {
        long id = create(EXERCISE);
        send(ROOT + "/" + id + "/checks", AUTHOR, rev(1)).andExpect(status().isAccepted());
        checks.finish(checks.claim(60).orElseThrow(), "ACCEPTED");
        jdbc.sql(
                        "DELETE FROM course_author_assignment WHERE author_id=(SELECT id FROM account WHERE email=:author)")
                .param("author", AUTHOR)
                .update();
        assertThat(checks.claim(60)).isEmpty();
        assertThat(
                        jdbc.sql(
                                        "SELECT check_error FROM author_proposal WHERE id=:id AND state='CHECK_FAILED' AND lease_token IS NULL")
                                .param("id", id)
                                .query(String.class)
                                .single())
                .isEqualTo("ASSIGNMENT_INACTIVE");
    }

    @Test
    void returnedExerciseMustPassAgainBeforePublishingExactlyOnce() throws Exception {
        long id = create(EXERCISE);
        String path = ROOT + "/" + id;
        for (int start : new int[] {1, 7}) {
            send(path + "/checks", AUTHOR, rev(start)).andExpect(status().isAccepted());
            checks.finish(checks.claim(60).orElseThrow(), "ACCEPTED");
            checks.finish(checks.claim(60).orElseThrow(), "ACCEPTED");
            send(path + "/submissions", AUTHOR, rev(start + 3)).andExpect(status().isOk());
            if (start == 1) {
                review(id, 5, "REQUEST_CHANGES", "Fix example").andExpect(status().isOk());
                edit(id, 6, EXERCISE.replace("Explain", "Updated")).andExpect(status().isOk());
            }
        }
        review(id, 11, "APPROVE", "").andExpect(status().isOk());
        long exercise =
                number(review(id, 12, "PUBLISH", "").andExpect(status().isOk()), "exerciseId");
        review(id, 12, "PUBLISH", "").andExpect(status().isConflict());
        read("/api/v1/exercises/" + exercise, STUDENT)
                .andExpect(jsonPath("$.publicTests.length()").value(1))
                .andExpect(jsonPath("$.publicTests[0].expectedOutput").value("PASS"))
                .andExpect(jsonPath("$.referenceSolution").doesNotHaveJsonPath());
        assertThat(
                        jdbc.sql(
                                        "SELECT count(*) FROM test_case WHERE exercise_id=:id AND NOT is_public")
                                .param("id", exercise)
                                .query(Integer.class)
                                .single())
                .isOne();
    }

    @Test
    void rateLimitsReferenceChecksPerAuthor() throws Exception {
        long id = create(EXERCISE);
        String path = ROOT + "/" + id + "/checks";
        for (int revision = 1; revision <= 9; revision += 2) {
            send(path, AUTHOR, rev(revision)).andExpect(status().isAccepted());
            checks.finish(checks.claim(60).orElseThrow(), "GRADER_UNAVAILABLE");
        }
        send(path, AUTHOR, rev(11)).andExpect(status().isTooManyRequests());
    }

    @Test
    void requiresPublicAndHiddenCasesAndBlocksFailedChecks() throws Exception {
        long invalid = create(EXERCISE.replace("false", "true"));
        send(ROOT + "/" + invalid + "/checks", AUTHOR, rev(1)).andExpect(status().isBadRequest());
        long id = create(EXERCISE);
        send(ROOT + "/" + id + "/checks", AUTHOR, rev(1)).andExpect(status().isAccepted());
        checks.finish(checks.claim(60).orElseThrow(), "WRONG_ANSWER");
        read(ROOT + "/" + id, AUTHOR).andExpect(jsonPath("$.checkError").value("WRONG_ANSWER"));
        send(ROOT + "/" + id + "/submissions", AUTHOR, rev(3)).andExpect(status().isConflict());
    }

    @Test
    void quizRequiresCompleteAnswersAndSavesBestByUserAndVersion() throws Exception {
        mvc.perform(get(QUIZ)).andExpect(status().isUnauthorized());
        var first =
                read(QUIZ, STUDENT)
                        .andExpect(jsonPath("$.questions.length()").value(3))
                        .andExpect(jsonPath("$.questions[0].correctIndex").doesNotHaveJsonPath())
                        .andExpect(jsonPath("$.questions[0].explanation").doesNotHaveJsonPath());
        long version = number(first, "quizId");
        attempt(version, "[1]").andExpect(status().isBadRequest());
        attempt(version, "[1,-1,2]").andExpect(status().isBadRequest());
        attempt(version, "[1,0,3]").andExpect(status().isBadRequest());
        attempt(version, "[1,0,2]").andExpect(jsonPath("$.result.correctCount").value(3));
        attempt(version, "[0,1,0]")
                .andExpect(jsonPath("$.result.bestCount").value(3))
                .andExpect(jsonPath("$.result.correctCount").value(0))
                .andExpect(jsonPath("$.result.attempts").value(2));
        read(QUIZ, OTHER).andExpect(jsonPath("$.result").doesNotExist());
        long id = create(QUESTIONS);
        long parallel = create(QUESTIONS);
        send(ROOT + "/" + id + "/submissions", AUTHOR, rev(1)).andExpect(status().isOk());
        review(id, 2, "APPROVE", "").andExpect(jsonPath("$.summary.state").value("APPROVED"));
        read(QUIZ, STUDENT).andExpect(jsonPath("$.quizId").value(version));
        long next = number(review(id, 3, "PUBLISH", "").andExpect(status().isOk()), "quizId");
        review(id, 3, "PUBLISH", "").andExpect(status().isConflict());
        send(ROOT + "/" + parallel + "/submissions", AUTHOR, rev(1))
                .andExpect(status().isConflict());
        read(QUIZ, STUDENT).andExpect(jsonPath("$.result").doesNotExist());
        attempt(version, "[1,0,2]").andExpect(status().isConflict());
        attempt(next, "[0]")
                .andExpect(jsonPath("$.result.feedback[0].explanation").value("PRIVATE_QUIZ"))
                .andExpect(jsonPath("$.result.attempts").value(1));
        jdbc.sql("UPDATE lesson SET published_at=NULL WHERE id=:id").param("id", lesson).update();
        read(QUIZ, STUDENT).andExpect(status().isNotFound());
        attempt(next, "[0]").andExpect(status().isNotFound());
    }

    @Test
    void rejectsInvalidKeysDuplicateChoicesAndRevokedPublication() throws Exception {
        send(ROOT, AUTHOR, createBody(QUESTIONS.replace("\"5\"", "\"6\"")))
                .andExpect(status().isBadRequest());
        send(ROOT, AUTHOR, createBody(QUESTIONS.replace(":0", ":9")))
                .andExpect(status().isBadRequest());
        send(ROOT, AUTHOR, createBody("{}")).andExpect(status().isBadRequest());
        long id = create(QUESTIONS);
        send(ROOT + "/" + id + "/submissions", AUTHOR, rev(1)).andExpect(status().isOk());
        review(id, 2, "APPROVE", "").andExpect(status().isOk());
        jdbc.sql(
                        "DELETE FROM course_author_assignment WHERE author_id=(SELECT id FROM account WHERE email=:email)")
                .param("email", AUTHOR)
                .update();
        review(id, 3, "PUBLISH", "").andExpect(status().isNotFound());
    }

    private String createBody(String document) {
        return "{\"lessonId\":" + lesson + ",\"document\":" + document + "}";
    }

    private long create(String doc) throws Exception {
        var body =
                send(ROOT, AUTHOR, createBody(doc))
                        .andExpect(status().isCreated())
                        .andReturn()
                        .getResponse()
                        .getContentAsByteArray();
        return JSON.readTree(body).path("summary").path("id").asLong();
    }

    private long number(ResultActions result, String field) throws Exception {
        return JSON.readTree(result.andReturn().getResponse().getContentAsByteArray())
                .path(field)
                .asLong();
    }

    private String role(String who) {
        return who.equals(ADMIN) ? "ADMIN" : who.equals(STUDENT) ? "LEARNER" : "AUTHOR";
    }

    private String rev(long revision) {
        return "{\"revision\":" + revision + "}";
    }

    private String decision(long rev, String action, String comment) {
        return "{\"revision\":"
                + rev
                + ",\"decision\":\""
                + action
                + "\",\"comment\":\""
                + comment
                + "\"}";
    }

    private ResultActions read(String path, String who) throws Exception {
        return mvc.perform(get(path).with(user(who).roles(role(who))));
    }

    private ResultActions send(String path, String who, String body) throws Exception {
        return mvc.perform(
                post(path)
                        .with(user(who).roles(role(who)))
                        .with(csrf())
                        .contentType("application/json")
                        .content(body));
    }

    private ResultActions edit(long id, long rev, String doc) throws Exception {
        return mvc.perform(
                put(ROOT + "/" + id)
                        .with(user(AUTHOR).roles("AUTHOR"))
                        .with(csrf())
                        .contentType("application/json")
                        .content("{\"revision\":" + rev + ",\"document\":" + doc + "}"));
    }

    private ResultActions review(long id, long rev, String action, String comment)
            throws Exception {
        return send(QUEUE + "/" + id + "/decisions", ADMIN, decision(rev, action, comment));
    }

    private ResultActions attempt(long id, String answers) throws Exception {
        return send(QUIZ, STUDENT, "{\"quizId\":" + id + ",\"answers\":" + answers + "}");
    }
}
