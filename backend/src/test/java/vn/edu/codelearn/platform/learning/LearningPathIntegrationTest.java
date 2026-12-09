package vn.edu.codelearn.platform.learning;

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
import org.springframework.http.HttpHeaders;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;
import vn.edu.codelearn.platform.learning.LearningPathViews.Choice;
import vn.edu.codelearn.platform.learning.LearningPathViews.DraftQuestion;
import vn.edu.codelearn.platform.learning.LearningPathViews.Edge;
import vn.edu.codelearn.platform.learning.LearningPathViews.Level;
import vn.edu.codelearn.platform.learning.LearningPathViews.Node;
import vn.edu.codelearn.platform.learning.LearningPathViews.Resource;
import vn.edu.codelearn.platform.learning.LearningPathViews.ResourceType;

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
class LearningPathIntegrationTest {

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final String ADMIN = "/api/v1/admin/learning-paths";
    private static final String PUBLIC = "/api/v1/learning-paths/";
    private static final String ME = "/api/v1/me/learning-paths/";
    private static final String PILOT = "python-co-ban";

    @Autowired private JdbcClient jdbc;
    @Autowired private MockMvc mvc;

    private final String slug = "roadmap-" + UUID.randomUUID().toString().substring(0, 8);
    private Actor admin;
    private Actor learner;
    private Actor other;
    private long exercise;

    @BeforeEach
    void fixtures() {
        admin = actor("admin-" + slug, "ADMIN");
        learner = actor("learner-" + slug, "LEARNER");
        other = actor("other-" + slug, "LEARNER");
        exercise =
                jdbc.sql(
                                """
                SELECT exercise.id FROM exercise JOIN published_lesson lesson ON lesson.id = exercise.lesson_id
                WHERE lesson.course_slug = 'python-co-ban' AND lesson.slug = 'dieu-kien'
                ORDER BY id LIMIT 1
                """)
                        .query(Long.class)
                        .single();
    }

    @Test
    void separatesDraftAndPublicGraphAndKeepsNodeIdentityStable() throws Exception {
        long path = createPath();
        mvc.perform(get(PUBLIC + slug)).andExpect(status().isNotFound());
        save(path, 1, "Pilot path", nodes(), edges(), questions())
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unavailableNodeIds.length()").value(0));
        publish(path, 2)
                .andExpect(jsonPath("$.levels.length()").value(5))
                .andExpect(jsonPath("$.edges.length()").value(4));
        var reordered = nodes().reversed();
        save(path, 2, "Reworked title", reordered, edges(), questions()).andExpect(status().isOk());
        mvc.perform(get(PUBLIC + slug))
                .andExpect(jsonPath("$.title").value("Pilot path"))
                .andExpect(jsonPath("$.version").value(2));
        mvc.perform(get(ADMIN).with(user(admin.email()).roles("ADMIN")))
                .andExpect(jsonPath("$.items[0].publishedRevision").value(2));
        save(path, 2, "Old editor", reordered, edges(), questions())
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("ROADMAP_REVISION_CONFLICT"));
        publish(path, 3).andExpect(jsonPath("$.title").value("Reworked title"));
        var rebound = List.of(node("intro", Level.BEGINNER, lesson("dieu-kien")));
        save(path, 3, "Rebound", rebound, List.of(), questions())
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("ROADMAP_NODE_RESOURCE_CHANGED"))
                .andExpect(jsonPath("$.nodeId").value("intro"));
    }

    @Test
    void rejectsInvalidEdgesNodesAndResourcesBeforePublishing() throws Exception {
        long path = createPath();
        save(path, 1, "Self edge", nodes(), List.of(new Edge("intro", "intro")), questions())
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("ROADMAP_INVALID_EDGE"));
        save(path, 1, "Dangling edge", nodes(), List.of(new Edge("intro", "missing")), questions())
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.toNodeId").value("missing"));
        save(
                        path,
                        1,
                        "Cycle",
                        nodes(),
                        List.of(new Edge("intro", "join"), new Edge("join", "intro")),
                        questions())
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("ROADMAP_CYCLE"));
        save(
                        path,
                        1,
                        "Duplicate",
                        List.of(nodes().getFirst(), nodes().getFirst()),
                        List.of(),
                        questions())
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("ROADMAP_DUPLICATE_NODE"));
        var missing = List.of(node("missing", Level.BEGINNER, lesson("not-published")));
        save(path, 1, "Draft resource", missing, List.of(), questions()).andExpect(status().isOk());
        write(post(ADMIN + "/" + path + "/publication"), admin, Map.of("revision", 2))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("ROADMAP_RESOURCE_UNAVAILABLE"));
        mvc.perform(get(PUBLIC + slug)).andExpect(status().isNotFound());
    }

    @Test
    void tracksUnavailableNodeIdsInDraftWithoutBlockingSave() throws Exception {
        long path = createPath();
        var mixed =
                List.of(
                        node("z-missing", Level.BEGINNER, lesson("not-published")),
                        node("a-missing", Level.FOUNDATION, lesson("also-missing")),
                        node("ok", Level.INTERMEDIATE, lesson("xin-chao-python")));
        save(path, 1, "Mixed resources", mixed, List.of(), questions())
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unavailableNodeIds[0]").value("a-missing"))
                .andExpect(jsonPath("$.unavailableNodeIds[1]").value("z-missing"))
                .andExpect(jsonPath("$.unavailableNodeIds.length()").value(2));
        readPrivate(ADMIN + "/" + path + "/draft", admin)
                .andExpect(jsonPath("$.unavailableNodeIds[0]").value("a-missing"))
                .andExpect(jsonPath("$.unavailableNodeIds[1]").value("z-missing"));
    }

    @Test
    void persistsAndValidatesOptionalDurationMinutesAndReadsLegacyJsonb() throws Exception {
        long path = createPath();
        var invalidZero = List.of(node("n1", Level.BEGINNER, lesson("xin-chao-python"), 0));
        save(path, 1, "Invalid min", invalidZero, List.of(), questions())
                .andExpect(status().isBadRequest());
        var invalidMax = List.of(node("n1", Level.BEGINNER, lesson("xin-chao-python"), 6001));
        save(path, 1, "Invalid max", invalidMax, List.of(), questions())
                .andExpect(status().isBadRequest());
        var validNodes =
                List.of(
                        node("n1", Level.BEGINNER, lesson("xin-chao-python"), 45),
                        node("n2", Level.FOUNDATION, lesson("bien-va-gia-tri"), null));
        save(path, 1, "Timed path", validNodes, List.of(), questions())
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nodes[0].durationMinutes").value(45))
                .andExpect(jsonPath("$.nodes[1].durationMinutes").doesNotExist());
        publish(path, 2)
                .andExpect(jsonPath("$.nodes[0].durationMinutes").value(45))
                .andExpect(jsonPath("$.nodes[1].durationMinutes").doesNotExist());
        assertLegacyJsonbWithoutDurationMinutes();
    }

    @Test
    void gradesVersionedPlacementWithoutRevealingAnswersAndKeepsAttemptsPrivate() throws Exception {
        long path = publishedPath();
        mvc.perform(get(PUBLIC + slug + "/placement"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.questions[0].correctChoiceId").doesNotExist());
        String submit = ME + path + "/placement-attempts";
        var submitted =
                write(post(submit), learner, placement(2, "right"))
                        .andExpect(status().isCreated())
                        .andExpect(jsonPath("$.percent").value(100))
                        .andExpect(jsonPath("$.recommendedLevel").value("SENIOR"))
                        .andExpect(jsonPath("$.startNodeId").value("join"));
        assertPrivateAttempt(submit, submitted);
        write(post(submit), learner, placement(2, "not-an-option"))
                .andExpect(status().isBadRequest());
        readPrivate(submit, other).andExpect(jsonPath("$.totalElements").value(0));
        readPrivate(submit, learner).andExpect(jsonPath("$.totalElements").value(1));
        save(path, 2, "New placement", nodes(), edges(), questions()).andExpect(status().isOk());
        publish(path, 3);
        write(post(submit), learner, placement(2, "right"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.currentRevision").value(3));
    }

    @Test
    void calculatesPrivateProgressFromPublishedLessonsAndAcceptedSubmissions() throws Exception {
        long path = publishedPath();
        String progress = ME + path + "/progress";
        mvc.perform(get(progress)).andExpect(status().isUnauthorized());
        write(
                        put("/api/v1/me/learning/courses/" + PILOT + "/lessons/xin-chao-python"),
                        learner,
                        Map.of("status", "COMPLETED"))
                .andExpect(status().isOk());
        jdbc.sql(
                        """
                INSERT INTO submission (user_id, exercise_id, language, source_code, status, verdict)
                VALUES (:learner, :exercise, 'python', 'fixture', 'DONE', 'ACCEPTED')
                """)
                .param("learner", learner.id())
                .param("exercise", exercise)
                .update();
        readPrivate(progress, learner)
                .andExpect(jsonPath("$.nodes[0].status").value("COMPLETED"))
                .andExpect(jsonPath("$.nodes[1].status").value("COMPLETED"))
                .andExpect(jsonPath("$.percent").value(54));
        readPrivate(progress, other).andExpect(jsonPath("$.percent").value(0));
        jdbc.sql(
                        """
                UPDATE lesson SET published_at = NULL
                WHERE id = (SELECT lesson_id FROM exercise WHERE id = :id)
                """)
                .param("id", exercise)
                .update();
        readPrivate(progress, learner)
                .andExpect(jsonPath("$.nodes[1].status").value("UNAVAILABLE"));
        mvc.perform(get(PUBLIC + slug)).andExpect(jsonPath("$.nodes[1].available").value(false));
    }

    @Test
    void requiresAdminAndCsrfOnDraftWrites() throws Exception {
        var draft = Map.of("slug", slug, "title", "Roadmap", "description", "Description");
        write(post(ADMIN), learner, draft).andExpect(status().isForbidden());
        mvc.perform(
                        post(ADMIN)
                                .with(user(admin.email()).roles("ADMIN"))
                                .contentType("application/json")
                                .content(JSON.writeValueAsString(draft)))
                .andExpect(status().isForbidden());
    }

    private long publishedPath() throws Exception {
        long id = createPath();
        save(id, 1, "Pilot path", nodes(), edges(), questions()).andExpect(status().isOk());
        publish(id, 2);
        return id;
    }

    private long createPath() throws Exception {
        var response =
                write(
                                post(ADMIN),
                                admin,
                                Map.of(
                                        "slug",
                                        slug,
                                        "title",
                                        "Roadmap",
                                        "description",
                                        "Description"))
                        .andExpect(status().isCreated())
                        .andReturn()
                        .getResponse();
        long id = JSON.readTree(response.getContentAsString()).path("id").asLong();
        assertThat(response.getHeader(HttpHeaders.LOCATION)).isEqualTo(ADMIN + "/" + id + "/draft");
        return id;
    }

    private void assertPrivateAttempt(String collection, ResultActions submitted) throws Exception {
        var response = submitted.andReturn().getResponse();
        long attempt = JSON.readTree(response.getContentAsString()).path("id").asLong();
        String location = response.getHeader(HttpHeaders.LOCATION);
        assertThat(location).isEqualTo(collection + "/" + attempt);
        readPrivate(location, learner).andExpect(jsonPath("$.id").value(attempt));
        mvc.perform(get(location).with(user(other.email()).roles("LEARNER")))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("PLACEMENT_ATTEMPT_NOT_FOUND"));
    }

    private ResultActions save(
            long id,
            long revision,
            String title,
            List<Node> nodes,
            List<Edge> edges,
            List<DraftQuestion> questions)
            throws Exception {
        return write(
                put(ADMIN + "/" + id + "/draft"),
                admin,
                new LearningPathViews.Save(
                        revision, title, "Description", nodes, edges, questions));
    }

    private ResultActions publish(long id, long revision) throws Exception {
        return write(post(ADMIN + "/" + id + "/publication"), admin, Map.of("revision", revision))
                .andExpect(status().isOk());
    }

    private ResultActions readPrivate(String path, Actor actor) throws Exception {
        return mvc.perform(get(path).with(user(actor.email()).roles(actor.role())))
                .andExpect(status().isOk());
    }

    private ResultActions write(MockHttpServletRequestBuilder request, Actor actor, Object input)
            throws Exception {
        return mvc.perform(
                request.with(user(actor.email()).roles(actor.role()))
                        .with(csrf())
                        .contentType("application/json")
                        .content(JSON.writeValueAsString(input)));
    }

    private Object placement(int version, String choice) {
        return Map.of(
                "version",
                version,
                "answers",
                List.of(Map.of("questionId", "q1", "choiceId", choice)));
    }

    private List<DraftQuestion> questions() {
        return List.of(
                new DraftQuestion(
                        "q1",
                        "Question",
                        List.of(
                                new Choice("right", "Correct choice"),
                                new Choice("wrong", "Other choice")),
                        "right"));
    }

    private List<Node> nodes() {
        return List.of(
                node("intro", Level.BEGINNER, lesson("xin-chao-python")),
                node(
                        "practice",
                        Level.FOUNDATION,
                        new Resource(ResourceType.EXERCISE, null, null, exercise)),
                node(
                        "course",
                        Level.INTERMEDIATE,
                        new Resource(ResourceType.COURSE, PILOT, null, null)),
                node("join", Level.SENIOR, lesson("ham-co-ban")));
    }

    private List<Edge> edges() {
        return List.of(
                new Edge("intro", "practice"),
                new Edge("intro", "course"),
                new Edge("practice", "join"),
                new Edge("course", "join"));
    }

    private void assertLegacyJsonbWithoutDurationMinutes() throws Exception {
        String legacySlug = "legacy-" + slug;
        long legacyId = seedLegacyPath(legacySlug);
        readPrivate(ADMIN + "/" + legacyId + "/draft", admin)
                .andExpect(jsonPath("$.nodes[0].id").value("legacy-node"))
                .andExpect(jsonPath("$.nodes[0].durationMinutes").doesNotExist())
                .andExpect(jsonPath("$.unavailableNodeIds.length()").value(0));
        mvc.perform(get(PUBLIC + legacySlug))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nodes[0].durationMinutes").doesNotExist())
                .andExpect(jsonPath("$.nodes[0].available").value(true));
    }

    private long seedLegacyPath(String legacySlug) {
        String legacyDoc =
                """
                {"title":"Legacy","description":"Legacy desc","nodes":[{"id":"legacy-node",
                "level":"BEGINNER","title":"Legacy node","description":"Legacy node desc",
                "position":0,"x":10.0,"y":20.0,"resource":{"type":"COURSE",
                "courseSlug":"python-co-ban","lessonSlug":null,"exerciseId":null}}],
                "edges":[],"placement":[]}
                """;
        long legacyId =
                jdbc.sql(
                                "INSERT INTO learning_path (slug, draft_document) VALUES (:slug, CAST(:doc AS jsonb)) RETURNING id")
                        .param("slug", legacySlug)
                        .param("doc", legacyDoc)
                        .query(Long.class)
                        .single();
        jdbc.sql(
                        """
                INSERT INTO learning_path_release (path_id, revision, document, published_by)
                VALUES (:id, 1, CAST(:doc AS jsonb), :admin)
                """)
                .param("id", legacyId)
                .param("doc", legacyDoc)
                .param("admin", admin.id())
                .update();
        jdbc.sql("UPDATE learning_path SET published_revision = 1 WHERE id = :id")
                .param("id", legacyId)
                .update();
        return legacyId;
    }

    private Node node(String id, Level level, Resource resource) {
        return node(id, level, resource, null);
    }

    private Node node(String id, Level level, Resource resource, Integer durationMinutes) {
        return new Node(id, level, id, "Node", 0, 0.0, 0.0, resource, durationMinutes);
    }

    private Resource lesson(String lessonSlug) {
        return new Resource(ResourceType.LESSON, PILOT, lessonSlug, null);
    }

    private Actor actor(String label, String role) {
        String email = label + "@example.test";
        long id =
                jdbc.sql(
                                "INSERT INTO account (email, password_hash, role) VALUES (:email, 'fixture', :role) RETURNING id")
                        .param("email", email)
                        .param("role", role)
                        .query(Long.class)
                        .single();
        return new Actor(id, email, role);
    }

    record Actor(long id, String email, String role) {}
}
