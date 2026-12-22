package vn.edu.codelearn.platform.learning;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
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
class WeeklyGoalIntegrationTest {
    private static final String PATH = "/api/v1/me/learning/weekly-goal";
    private static final String ACHIEVEMENTS = "/api/v1/me/learning/achievements";
    private static final String LEARNER = "weekly-goal@example.test";
    private static final String OTHER = "weekly-other@example.test";

    @Autowired private MockMvc mvc;
    @Autowired private JdbcClient jdbc;
    private long learnerId;

    @BeforeEach
    void setup() {
        learnerId = account(LEARNER);
        account(OTHER);
    }

    @Test
    void countsDistinctVietnameseDatesAndExcludesThePreviousWeek() throws Exception {
        jdbc.sql(
                        """
                WITH boundary AS (
                    SELECT date_trunc('week', CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Ho_Chi_Minh')
                        AT TIME ZONE 'Asia/Ho_Chi_Minh' AS monday
                ), sample AS (
                    SELECT id, row_number() OVER (ORDER BY position) AS ordering
                    FROM published_lesson WHERE course_slug = 'python-co-ban' ORDER BY position LIMIT 3
                ), event AS (
                    SELECT id, CASE WHEN ordering = 3 THEN monday - INTERVAL '1 second' ELSE monday END AS event_time
                    FROM sample CROSS JOIN boundary
                )
                INSERT INTO lesson_progress (user_id, lesson_id, last_viewed_at, completed_at)
                SELECT :userId, id, event_time, event_time FROM event
                """)
                .param("userId", learnerId)
                .update();

        save(3).andExpect(status().isOk()).andExpect(jsonPath("$.completedDays").value(1));
        mvc.perform(get(PATH).with(user(OTHER)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.daysPerWeek").value(0))
                .andExpect(jsonPath("$.completedDays").value(0));
        save(0).andExpect(status().isOk()).andExpect(jsonPath("$.daysPerWeek").value(0));
    }

    @Test
    void requiresOwnSessionAndValidTarget() throws Exception {
        mvc.perform(get(PATH)).andExpect(status().isUnauthorized());
        mvc.perform(
                        put(PATH)
                                .with(user(LEARNER))
                                .contentType("application/json")
                                .content("{\"daysPerWeek\":1}"))
                .andExpect(status().isForbidden());
        save(8).andExpect(status().isBadRequest());
        save(2).andExpect(status().isOk()).andExpect(header().string("Cache-Control", "no-store"));
        mvc.perform(get(PATH).with(user(LEARNER)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.daysPerWeek").value(2));
    }

    @Test
    void awardsEachMilestoneOnceAndKeepsItPrivate() throws Exception {
        mvc.perform(get(ACHIEVEMENTS)).andExpect(status().isUnauthorized());
        save(1).andExpect(status().isOk());
        var lessons =
                jdbc.sql(
                                "SELECT slug FROM published_lesson WHERE course_slug = 'python-co-ban' ORDER BY position")
                        .query(String.class)
                        .list();
        assertThat(lessons).hasSizeGreaterThan(1);
        complete(lessons.getFirst());
        mvc.perform(get(ACHIEVEMENTS).with(user(LEARNER)))
                .andExpect(
                        jsonPath("$[*].code")
                                .value(containsInAnyOrder("FIRST_LESSON", "FIRST_WEEKLY_GOAL")));
        for (String lesson : lessons.subList(1, lessons.size())) complete(lesson);
        var before =
                mvc.perform(get(ACHIEVEMENTS).with(user(LEARNER)))
                        .andExpect(
                                jsonPath("$[*].code")
                                        .value(
                                                containsInAnyOrder(
                                                        "FIRST_LESSON",
                                                        "FIRST_COURSE",
                                                        "FIRST_WEEKLY_GOAL")))
                        .andReturn()
                        .getResponse()
                        .getContentAsString();
        complete(lessons.getFirst());
        save(0).andExpect(status().isOk());
        var after =
                mvc.perform(get(ACHIEVEMENTS).with(user(LEARNER)))
                        .andReturn()
                        .getResponse()
                        .getContentAsString();
        assertThat(after).isEqualTo(before);
        mvc.perform(get(ACHIEVEMENTS).with(user(OTHER))).andExpect(jsonPath("$").isEmpty());
    }

    private void complete(String slug) throws Exception {
        mvc.perform(
                        put("/api/v1/me/learning/courses/python-co-ban/lessons/" + slug)
                                .with(user(LEARNER))
                                .with(csrf())
                                .contentType("application/json")
                                .content("{\"status\":\"COMPLETED\"}"))
                .andExpect(status().isOk());
    }

    private long account(String email) {
        return jdbc.sql(
                        "INSERT INTO account (email, password_hash, role) VALUES (:email, 'test', 'LEARNER') RETURNING id")
                .param("email", email)
                .query(Long.class)
                .single();
    }

    private ResultActions save(int days) throws Exception {
        return mvc.perform(
                put(PATH)
                        .with(user(LEARNER))
                        .with(csrf())
                        .contentType("application/json")
                        .content("{\"daysPerWeek\":" + days + "}"));
    }
}
