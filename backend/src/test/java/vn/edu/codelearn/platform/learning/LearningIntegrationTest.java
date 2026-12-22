package vn.edu.codelearn.platform.learning;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.AfterEach;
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
class LearningIntegrationTest {

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private final String key = UUID.randomUUID().toString().substring(0, 12);
    private final String course = "progress-" + key;
    private final String learner = key + "@example.test";
    private final String other = "other-" + learner;

    @Autowired private MockMvc mvc;
    @Autowired private JdbcClient jdbc;

    @BeforeEach
    void fixtures() {
        long courseId =
                jdbc.sql(
                                """
                INSERT INTO course (slug, title, summary, published_at)
                VALUES (:slug, 'Progress QA', 'Test course', now()) RETURNING id
                """)
                        .param("slug", course)
                        .query(Long.class)
                        .single();
        jdbc.sql(
                        """
                INSERT INTO lesson (course_id, slug, title, position, body_markdown, published_at)
                VALUES (:id, 'first', 'First', 1, 'Body', now()),
                       (:id, 'draft', 'Draft', 2, 'Body', NULL),
                       (:id, 'last', 'Last', 3, 'Body', now())
                """)
                .param("id", courseId)
                .update();
        jdbc.sql(
                        """
                INSERT INTO account (email, password_hash, role)
                VALUES (:learner, 'test-only', 'LEARNER'), (:other, 'test-only', 'LEARNER')
                """)
                .param("learner", learner)
                .param("other", other)
                .update();
    }

    @AfterEach
    void removeFixtures() {
        jdbc.sql(
                        """
                DELETE FROM lesson WHERE course_id = (SELECT id FROM course WHERE slug = :slug)
                """)
                .param("slug", course)
                .update();
        jdbc.sql("DELETE FROM course WHERE slug = :slug").param("slug", course).update();
        jdbc.sql("DELETE FROM account WHERE email IN (:learner, :other)")
                .param("learner", learner)
                .param("other", other)
                .update();
    }

    @Test
    void requiresSessionAndCsrfAndValidatesStatus() throws Exception {
        mvc.perform(get(progressPath())).andExpect(status().isUnauthorized());
        mvc.perform(
                        put(progressPath() + "/lessons/first")
                                .with(user(learner))
                                .contentType("application/json")
                                .content("{\"status\":\"COMPLETED\"}"))
                .andExpect(status().isForbidden());
        update(learner, "first", "NOT_STARTED").andExpect(status().isBadRequest());
        update(learner, "draft", "COMPLETED").andExpect(status().isNotFound());
        mvc.perform(
                        post("/api/v1/tutor/hints")
                                .with(user(learner))
                                .with(csrf())
                                .contentType("application/json")
                                .content(
                                        """
                {"courseSlug":"python-co-ban","lessonSlug":"dieu-kien","question":"Câu hỏi"}
                """))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.code").value("TUTOR_UNAVAILABLE"));
    }

    @Test
    void storesCompletionOnceAndContinuesWithNextVisibleLesson() throws Exception {
        mvc.perform(get("/api/v1/me/learning/continue").with(user(learner)))
                .andExpect(jsonPath("$.item").value(nullValue()));
        update(learner, "first", "IN_PROGRESS")
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"));
        String completed = completionTimestamp(update(learner, "first", "COMPLETED"));
        assertThat(completionTimestamp(update(learner, "first", "COMPLETED"))).isEqualTo(completed);
        assertThat(completionTimestamp(update(learner, "first", "IN_PROGRESS")))
                .isEqualTo(completed);
        mvc.perform(get(progressPath()).with(user(learner)))
                .andExpect(jsonPath("$.percent").value(50))
                .andExpect(jsonPath("$.lessons[1].lessonSlug").value("last"));
        mvc.perform(get(progressPath()).with(user(other)))
                .andExpect(jsonPath("$.percent").value(0))
                .andExpect(jsonPath("$.lessons[0].status").value("NOT_STARTED"));
        mvc.perform(get("/api/v1/me/learning/continue").with(user(learner)))
                .andExpect(jsonPath("$.item.lessonSlug").value("last"));
        update(learner, "last", "COMPLETED").andExpect(status().isOk());
        mvc.perform(get("/api/v1/me/learning/continue").with(user(learner)))
                .andExpect(jsonPath("$.item").value(nullValue()));
    }

    @Test
    void continuesTheMostRecentlyOpenedCourseWithAnIncompleteLesson() throws Exception {
        var continuePath = "/api/v1/me/learning/continue";
        var python = "/api/v1/me/learning/courses/python-co-ban/lessons/xin-chao-python";
        mvc.perform(
                        put(python)
                                .with(user(learner))
                                .with(csrf())
                                .contentType("application/json")
                                .content("{\"status\":\"IN_PROGRESS\"}"))
                .andExpect(status().isOk());
        update(learner, "first", "IN_PROGRESS").andExpect(status().isOk());
        mvc.perform(get(continuePath).with(user(learner)))
                .andExpect(jsonPath("$.item.courseSlug").value(course));
        update(learner, "first", "COMPLETED").andExpect(status().isOk());
        update(learner, "last", "COMPLETED").andExpect(status().isOk());
        mvc.perform(get(continuePath).with(user(learner)))
                .andExpect(jsonPath("$.item.courseSlug").value("python-co-ban"));
    }

    @Test
    void hidesWithdrawnLessonsAndKeepsProgressOnRepublish() throws Exception {
        update(learner, "first", "COMPLETED").andExpect(status().isOk());
        var roadmap = get("/api/v1/roadmaps/" + course);
        mvc.perform(roadmap)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nodes[0].id").value("first"))
                .andExpect(jsonPath("$.edges[0].from").value("first"))
                .andExpect(jsonPath("$.edges[0].to").value("last"));
        setPublication(false);
        mvc.perform(roadmap)
                .andExpect(jsonPath("$.nodes.length()").value(1))
                .andExpect(jsonPath("$.edges.length()").value(0));
        mvc.perform(get(progressPath()).with(user(learner)))
                .andExpect(jsonPath("$.completedLessons").value(0));
        update(learner, "first", "COMPLETED").andExpect(status().isNotFound());
        setPublication(true);
        mvc.perform(get(progressPath()).with(user(learner)))
                .andExpect(jsonPath("$.completedLessons").value(1));
    }

    @Test
    void concurrentViewsAndCompletionsLeaveExactlyOneCompletedRow() throws Exception {
        try (var tasks = Executors.newVirtualThreadPerTaskExecutor()) {
            var viewing =
                    tasks.submit(
                            () ->
                                    update(learner, "first", "IN_PROGRESS")
                                            .andExpect(status().isOk()));
            var completing =
                    tasks.submit(
                            () -> update(learner, "first", "COMPLETED").andExpect(status().isOk()));
            viewing.get();
            completing.get();
        }
        assertThat(
                        jdbc.sql(
                                        """
                SELECT count(*) FROM lesson_progress
                JOIN account ON account.id = lesson_progress.user_id
                WHERE account.email = :email AND completed_at IS NOT NULL
                """)
                                .param("email", learner)
                                .query(Integer.class)
                                .single())
                .isEqualTo(1);
    }

    private void setPublication(boolean published) {
        jdbc.sql(
                        """
                UPDATE lesson SET published_at = CASE WHEN :published THEN now() END
                FROM course WHERE course.id = lesson.course_id AND course.slug = :course
                    AND lesson.slug = 'first'
                """)
                .param("published", published)
                .param("course", course)
                .update();
    }

    private ResultActions update(String email, String lesson, String value) throws Exception {
        return mvc.perform(
                put(progressPath() + "/lessons/" + lesson)
                        .with(user(email))
                        .with(csrf())
                        .contentType("application/json")
                        .content("{\"status\":\"" + value + "\"}"));
    }

    private String completionTimestamp(ResultActions result) throws Exception {
        var response =
                result.andExpect(status().isOk())
                        .andExpect(jsonPath("$.status").value("COMPLETED"))
                        .andReturn()
                        .getResponse();
        return JSON.readTree(response.getContentAsString()).path("completedAt").asString();
    }

    private String progressPath() {
        return "/api/v1/me/learning/courses/" + course;
    }
}
