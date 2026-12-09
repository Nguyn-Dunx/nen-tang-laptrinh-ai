package vn.edu.codelearn.platform.sandbox;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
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
import org.springframework.http.HttpHeaders;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest(
        properties = {
            "spring.datasource.url=${TEST_DB_URL}",
            "spring.datasource.username=${TEST_DB_USER}",
            "spring.datasource.password=${TEST_DB_PASSWORD}",
            "app.cors.allowed-origins=http://localhost:3000"
        })
@ActiveProfiles("dev")
@AutoConfigureMockMvc
@Transactional
@EnabledIfEnvironmentVariable(named = "TEST_DB_URL", matches = "jdbc:postgresql:.+")
class ExerciseAdminIntegrationTest {

    private static final String BASE = "/api/v1/admin/exercises";

    @Autowired private JdbcClient jdbc;
    @Autowired private MockMvc mvc;

    private final String suffix = UUID.randomUUID().toString().substring(0, 8);
    private final String pubCourseSlug = "pub-course-" + suffix;
    private final String draftCourseSlug = "draft-course-" + suffix;
    private String adminEmail;
    private long alphaId;
    private long betaId;
    private long gammaId;
    private long deltaId;

    @BeforeEach
    void fixtures() {
        adminEmail = "ex-admin-" + suffix + "@example.test";
        jdbc.sql(
                        "INSERT INTO account (email, password_hash, role) VALUES (:email, 'fixture', 'ADMIN')")
                .param("email", adminEmail)
                .update();
        long pubCourse = insertCourse(pubCourseSlug, "Published Course " + suffix, true);
        long draftCourse = insertCourse(draftCourseSlug, "Draft Course " + suffix, false);
        long pubLesson = insertLesson(pubCourse, "pub-lesson", "Published Lesson", 1, true);
        long draftLesson = insertLesson(pubCourse, "draft-lesson", "Draft Lesson", 2, false);
        long childPub = insertLesson(draftCourse, "child-pub", "Child Published", 1, true);
        alphaId = insertExercise(pubLesson, "Alpha_Lookup " + suffix, "EASY");
        insertExercise(pubLesson, "AlphaxLookup " + suffix, "EASY");
        betaId = insertExercise(pubLesson, "Beta Exercise " + suffix, "MEDIUM");
        gammaId = insertExercise(draftLesson, "Gamma Draft " + suffix, "HARD");
        deltaId = insertExercise(childPub, "Delta Child " + suffix, "EASY");
    }

    @Test
    void enforcesAdminAuthValidationAndCredentialedCors() throws Exception {
        mvc.perform(get(BASE)).andExpect(status().isUnauthorized());
        mvc.perform(get(BASE).with(user("learner@example.test").roles("LEARNER")))
                .andExpect(status().isForbidden());
        mvc.perform(get(BASE).with(user("author@example.test").roles("AUTHOR")))
                .andExpect(status().isForbidden());
        read("?page=-1").andExpect(status().isBadRequest());
        read("?size=0").andExpect(status().isBadRequest());
        read("?size=51").andExpect(status().isBadRequest());
        read("?courseSlug=UPPER").andExpect(status().isBadRequest());
        read("?lessonSlug=UPPER").andExpect(status().isBadRequest());
        read("?query=" + "a".repeat(201)).andExpect(status().isBadRequest());
        mvc.perform(
                        options(BASE)
                                .header(HttpHeaders.ORIGIN, "http://localhost:3000")
                                .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET"))
                .andExpect(status().isOk())
                .andExpect(
                        header().string(
                                        HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN,
                                        "http://localhost:3000"))
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_CREDENTIALS, "true"));
        mvc.perform(
                        options(BASE)
                                .header(HttpHeaders.ORIGIN, "https://unlisted.example")
                                .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET"))
                .andExpect(status().isForbidden());
    }

    @Test
    void filtersByCourseLessonQueryAndPublicationStatusWithPagination() throws Exception {
        read("?courseSlug=" + pubCourseSlug + "&lessonSlug=pub-lesson&page=0&size=2")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(3))
                .andExpect(jsonPath("$.items.length()").value(2))
                .andExpect(jsonPath("$.items[0].id").value(alphaId))
                .andExpect(jsonPath("$.items[0].language").value("python"))
                .andExpect(jsonPath("$.items[0].difficulty").value("EASY"))
                .andExpect(jsonPath("$.items[0].courseSlug").value(pubCourseSlug))
                .andExpect(jsonPath("$.items[0].lessonSlug").value("pub-lesson"))
                .andExpect(jsonPath("$.items[0].published").value(true));
        read("?courseSlug=" + pubCourseSlug + "&lessonSlug=pub-lesson&page=1&size=2")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].id").value(betaId));
        read(get(BASE).param("query", "ALPHA_LOOKUP " + suffix))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.items[0].id").value(alphaId));
        read("?query=" + suffix + "&lessonSlug=draft-lesson")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.items[0].id").value(gammaId))
                .andExpect(jsonPath("$.items[0].published").value(false));
        read(get(BASE).param("query", "Draft Course " + suffix))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.items[0].id").value(deltaId))
                .andExpect(jsonPath("$.items[0].published").value(false));
    }

    @Test
    void filtersByLessonTitleAndTreatsBlankQueryAsUnfiltered() throws Exception {
        read(get(BASE).param("query", "Child Published").param("courseSlug", draftCourseSlug))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.items[0].id").value(deltaId));
        read(get(BASE).param("query", "   ").param("courseSlug", pubCourseSlug))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(4));
    }

    private ResultActions read(String suffixQuery) throws Exception {
        return read(get(BASE + suffixQuery));
    }

    private ResultActions read(MockHttpServletRequestBuilder request) throws Exception {
        return mvc.perform(request.with(user(adminEmail).roles("ADMIN")));
    }

    private long insertCourse(String slug, String title, boolean published) {
        return jdbc.sql(
                        """
                INSERT INTO course (slug, title, summary, published_at)
                VALUES (:slug, :title, 'Summary', CASE WHEN :pub THEN now() ELSE NULL END)
                RETURNING id
                """)
                .param("slug", slug)
                .param("title", title)
                .param("pub", published)
                .query(Long.class)
                .single();
    }

    private long insertLesson(
            long courseId, String slug, String title, int position, boolean published) {
        return jdbc.sql(
                        """
                INSERT INTO lesson (course_id, slug, title, position, body_markdown, published_at)
                VALUES (:course, :slug, :title, :pos, 'Body', CASE WHEN :pub THEN now() ELSE NULL END)
                RETURNING id
                """)
                .param("course", courseId)
                .param("slug", slug)
                .param("title", title)
                .param("pos", position)
                .param("pub", published)
                .query(Long.class)
                .single();
    }

    private long insertExercise(long lessonId, String title, String difficulty) {
        return jdbc.sql(
                        """
                INSERT INTO exercise (lesson_id, title, language, difficulty, statement_md, starter_code,
                    grading_type, max_score)
                VALUES (:lesson, :title, 'python', :diff, 'Statement', '', 'OUTPUT_MATCH', 100)
                RETURNING id
                """)
                .param("lesson", lessonId)
                .param("title", title)
                .param("diff", difficulty)
                .query(Long.class)
                .single();
    }
}
