package vn.edu.codelearn.platform.learning;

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
class StudyIntegrationTest {
    private static final String URL = "/api/v1/me/learning/study";
    private static final String ME = "goal@example.test";
    private static final String OTHER = "other-goal@example.test";
    @Autowired private MockMvc mvc;
    @Autowired private JdbcClient jdbc;
    private long lesson;
    private long id;

    @BeforeEach
    void setup() {
        id =
                jdbc.sql(
                                "INSERT INTO account(email,password_hash,role) VALUES(:email,'fixture','LEARNER') RETURNING id")
                        .param("email", ME)
                        .query(Long.class)
                        .single();
        jdbc.sql("INSERT INTO account(email,password_hash,role) VALUES(:email,'fixture','LEARNER')")
                .param("email", OTHER)
                .update();
        lesson =
                jdbc.sql(
                                "SELECT id FROM published_lesson WHERE course_slug='python-co-ban' AND slug='dieu-kien'")
                        .query(Long.class)
                        .single();
    }

    @Test
    void privateGoalValidatesBoundsAndSession() throws Exception {
        mvc.perform(get(URL)).andExpect(status().isUnauthorized());
        mvc.perform(put(URL).with(user(ME).roles("LEARNER"))).andExpect(status().isForbidden());
        for (int value : new int[] {0, 22}) set(value).andExpect(status().isBadRequest());
        set(21).andExpect(status().isOk()).andExpect(jsonPath("$.goal").value(21));
        read(ME).andExpect(jsonPath("$.goal").value(21))
                .andExpect(header().string("Cache-Control", "no-store"));
        read(OTHER).andExpect(jsonPath("$.goal").value(3));
    }

    @Test
    void countsFirstCompletionsFromLocalMondayAndOnlyPublicLessons() throws Exception {
        jdbc.sql(
                        """
            INSERT INTO lesson_progress(user_id,lesson_id,last_viewed_at,completed_at)
            SELECT :id,id,now(),(date_trunc('week',now() AT TIME ZONE 'Asia/Ho_Chi_Minh') AT TIME ZONE 'Asia/Ho_Chi_Minh') -
               CASE WHEN id=:lesson THEN interval '0 seconds' ELSE interval '1 second' END
            FROM published_lesson WHERE course_slug='python-co-ban'
            """)
                .param("id", id)
                .param("lesson", lesson)
                .update();
        read(ME).andExpect(jsonPath("$.completed.length()").value(7))
                .andExpect(jsonPath("$.completed[0]").value(1))
                .andExpect(jsonPath("$.completed[6]").value(0));
        read(OTHER).andExpect(jsonPath("$.completed[0]").value(0));
        jdbc.sql("UPDATE lesson SET published_at=NULL WHERE id=:lesson")
                .param("lesson", lesson)
                .update();
        read(ME).andExpect(jsonPath("$.completed[0]").value(0));
    }

    @Test
    void reviewExcludesOtherUsersPerfectAndSupersededQuizzes() throws Exception {
        jdbc.sql(
                        """
            INSERT INTO lesson_quiz_result(user_id,quiz_id,answers,correct_count,best_count)
            SELECT :id,id,'[0,0,0]',1,1 FROM lesson_quiz WHERE lesson_id=:lesson ORDER BY id DESC LIMIT 1
            """)
                .param("id", id)
                .param("lesson", lesson)
                .update();
        read(ME).andExpect(jsonPath("$.review[0].correct").value(1))
                .andExpect(jsonPath("$.review[0].questions").doesNotHaveJsonPath());
        read(OTHER).andExpect(jsonPath("$.review").isEmpty());
        jdbc.sql("UPDATE lesson_quiz_result SET correct_count=3,best_count=3 WHERE user_id=:id")
                .param("id", id)
                .update();
        read(ME).andExpect(jsonPath("$.review").isEmpty());
        jdbc.sql("UPDATE lesson_quiz_result SET correct_count=0 WHERE user_id=:id")
                .param("id", id)
                .update();
        read(ME).andExpect(jsonPath("$.review.length()").value(1));
        jdbc.sql(
                        "INSERT INTO lesson_quiz(lesson_id,questions) SELECT lesson_id,questions FROM lesson_quiz WHERE lesson_id=:lesson")
                .param("lesson", lesson)
                .update();
        read(ME).andExpect(jsonPath("$.review").isEmpty());
    }

    private ResultActions set(int value) throws Exception {
        return mvc.perform(
                put(URL).with(user(ME).roles("LEARNER"))
                        .with(csrf())
                        .contentType("application/json")
                        .content("{\"lessons\":" + value + "}"));
    }

    private ResultActions read(String name) throws Exception {
        return mvc.perform(get(URL).with(user(name).roles("LEARNER"))).andExpect(status().isOk());
    }
}
