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

    @Test
    void plansArePrivateValidatedAndUseOnlyPublishedLessons() throws Exception {
        mvc.perform(put(URL + "/plan").with(user(ME).roles("LEARNER")))
                .andExpect(status().isForbidden());
        plan("missing", "NEW", "LEARN").andExpect(status().isNotFound());
        plan("python-co-ban", "UNKNOWN", "LEARN").andExpect(status().isBadRequest());
        jdbc.sql(
                        "INSERT INTO lesson_progress(user_id,lesson_id,last_viewed_at) VALUES(:id,:lesson,now())")
                .param("id", id)
                .param("lesson", lesson)
                .update();
        plan("python-co-ban", "NEW", "LEARN")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.plan.next.lessonSlug").value("xin-chao-python"));
        plan("python-co-ban", "FAMILIAR", "PRACTICE")
                .andExpect(jsonPath("$.plan.next.lessonSlug").value("dieu-kien"))
                .andExpect(jsonPath("$.plan.next.exerciseId").isNumber());
        read(OTHER).andExpect(jsonPath("$.plan").isEmpty());
        jdbc.sql("UPDATE lesson SET published_at=NULL WHERE id=:lesson")
                .param("lesson", lesson)
                .update();
        read(ME).andExpect(jsonPath("$.plan.next.lessonSlug").value("xin-chao-python"));
        practice(ME).andExpect(status().isNotFound());
    }

    @Test
    void activityDeduplicatesLessonsAndAcceptedWinsAcrossAttempts() throws Exception {
        jdbc.sql(
                        """
           INSERT INTO submission(user_id,exercise_id,language,source_code,status,verdict)
           SELECT :user,e.id,e.language,'test','DONE',v FROM exercise e
           CROSS JOIN (VALUES ('ACCEPTED'),('WRONG_ANSWER')) verdicts(v) WHERE e.lesson_id=:lesson
           """)
                .param("user", id)
                .param("lesson", lesson)
                .update();
        jdbc.sql(
                        """
           INSERT INTO quiz_study_day(user_id,day,lesson_id)
           SELECT :user,(now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date-n,:lesson FROM generate_series(0,2) n
           """)
                .param("user", id)
                .param("lesson", lesson)
                .update();
        read(ME).andExpect(jsonPath("$.activity.streak").value(3))
                .andExpect(jsonPath("$.activity.days[2].lessons").value(1));
        read(OTHER).andExpect(jsonPath("$.activity.streak").value(0));
        practice(ME)
                .andExpect(jsonPath("$.solved").value(1))
                .andExpect(jsonPath("$.attempted").value(1));
        practice(OTHER).andExpect(jsonPath("$.attempted").value(0));
        plan("python-co-ban", "FAMILIAR", "PRACTICE")
                .andExpect(jsonPath("$.plan.next.lessonSlug").value("xin-chao-python"));
    }

    @Test
    void yesterdayKeepsStreakButMissingTwoDaysEndsIt() {
        var today = java.time.LocalDate.of(2026, 1, 1);
        var days =
                java.util.List.of(
                        new StudyActivity.Day(today.minusDays(150), 1),
                        new StudyActivity.Day(today.minusDays(2), 1),
                        new StudyActivity.Day(today.minusDays(1), 3));
        var calendar = StudyActivity.summarize(days, today);
        org.assertj.core.api.Assertions.assertThat(calendar.streak()).isEqualTo(2);
        org.assertj.core.api.Assertions.assertThat(calendar.days()).hasSize(2);
        var later = StudyActivity.summarize(days, today.plusDays(1));
        org.assertj.core.api.Assertions.assertThat(later.streak()).isZero();
        org.assertj.core.api.Assertions.assertThat(later.longest()).isEqualTo(2);
    }

    private ResultActions plan(String course, String experience, String focus) throws Exception {
        return mvc.perform(
                put(URL + "/plan")
                        .with(user(ME).roles("LEARNER"))
                        .with(csrf())
                        .contentType("application/json")
                        .content(
                                """
           {"courseSlug":"%s","experience":"%s","focus":"%s"}
           """
                                        .formatted(course, experience, focus)));
    }

    private ResultActions practice(String email) throws Exception {
        return mvc.perform(
                get(URL + "/practice")
                        .with(user(email).roles("LEARNER"))
                        .param("courseSlug", "python-co-ban")
                        .param("lessonSlug", "dieu-kien"));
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
