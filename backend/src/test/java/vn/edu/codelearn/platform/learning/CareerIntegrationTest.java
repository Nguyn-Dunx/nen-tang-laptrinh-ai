package vn.edu.codelearn.platform.learning;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.jdbc.Sql;
import org.springframework.test.context.jdbc.SqlConfig;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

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
@Sql(
        scripts = "/db/careers/R__career_library.sql",
        config = @SqlConfig(separator = "^^^ END OF SCRIPT ^^^"))
class CareerIntegrationTest {
    @Autowired private MockMvc mvc;
    @Autowired private JdbcClient jdbc;
    @Autowired private CareerRepository repo;
    private static final String ME = "/api/v1/me/learning/careers";

    private long learner(String email) {
        return jdbc.sql(
                        "INSERT INTO account(email,password_hash,role) VALUES (:email,'fixture','LEARNER') RETURNING id")
                .param("email", email)
                .query(Long.class)
                .single();
    }

    @Test
    void separatesSelfAssessmentFromActualProgress() throws Exception {
        var uid = learner("one@example.test");
        var other = learner("two@example.test");
        var stages = repo.read(null);
        assertThat(stages)
                .hasSize(20)
                .allSatisfy(
                        s -> {
                            assertThat(s.skills())
                                    .hasSize(4)
                                    .allMatch(CareerRepository.Skill::quizAvailable);
                            assertThat(s.exerciseId()).isNotNull();
                        });
        var route = ME + "/" + stages.getFirst().id() + "/checks/";
        mvc.perform(get("/api/v1/careers")).andExpect(status().isOk());
        mvc.perform(get(ME)).andExpect(status().isUnauthorized());
        mvc.perform(put(route + "0").with(user("one@example.test").roles("LEARNER")))
                .andExpect(status().isForbidden());
        set(route + "0", true, 204);
        set(route + "0", true, 204);
        set(route + "2", true, 400);
        assertThat(repo.read(uid).getFirst().checked()).containsExactly(true, false);
        assertThat(repo.read(other)).isEqualTo(repo.read(null));
        assertThat(repo.read(uid).getFirst().skills()).isEqualTo(stages.getFirst().skills());
        set(route + "0", false, 204);
        assertThat(repo.read(uid)).isEqualTo(stages);
    }

    private void set(String path, boolean value, int expected) throws Exception {
        mvc.perform(
                        put(path)
                                .with(user("one@example.test").roles("LEARNER"))
                                .with(csrf())
                                .contentType("application/json")
                                .content("{\"checked\":" + value + "}"))
                .andExpect(status().is(expected));
    }

    @Test
    void latestQuizAndPublishedResourcesOnly() {
        long uid = learner("student@example.test");
        var stage = repo.read(null).getFirst();
        long lesson =
                jdbc.sql("SELECT lesson_id FROM career_skill WHERE stage_id=? AND position=1")
                        .param(stage.id())
                        .query(Long.class)
                        .single();
        jdbc.sql("INSERT INTO lesson_progress VALUES(?,?,now(),now())")
                .params(uid, lesson)
                .update();
        jdbc.sql(
                        "INSERT INTO lesson_quiz_result(user_id,quiz_id,answers,correct_count,best_count) SELECT ?,id,'[0]',0,1 FROM lesson_quiz WHERE lesson_id=?")
                .params(uid, lesson)
                .update();
        jdbc.sql(
                        "INSERT INTO submission(user_id,exercise_id,language,source_code,status,verdict,finished_at) VALUES (?,?,'python','fixture','DONE','ACCEPTED',now())")
                .params(uid, stage.exerciseId())
                .update();
        var own = repo.read(uid).getFirst();
        assertThat(own.accepted()).isTrue();
        assertThat(own.skills().getFirst().completed()).isTrue();
        assertThat(own.skills().getFirst().quizPassed()).isTrue();
        assertThat(repo.read(null).getFirst()).isEqualTo(stage);
        jdbc.sql(
                        "INSERT INTO lesson_quiz(lesson_id,questions) SELECT lesson_id,questions FROM lesson_quiz WHERE lesson_id=?")
                .param(lesson)
                .update();
        assertThat(repo.read(uid).getFirst().skills().getFirst().quizPassed()).isFalse();
        jdbc.sql("UPDATE lesson SET published_at=NULL WHERE id=?").param(lesson).update();
        assertThat(repo.read(null).getFirst().skills()).hasSize(3);
        jdbc.sql("UPDATE course SET published_at=NULL WHERE slug=?")
                .param(stage.skills().getFirst().courseSlug())
                .update();
        assertThat(repo.read(uid)).noneMatch(s -> s.track().equals(stage.track()));
    }

    private static final String ADMIN = "/api/v1/admin/careers";
    private static final String BOSS = "career-admin@example.test";

    private String template() throws Exception {
        long id = learner(BOSS);
        jdbc.sql("UPDATE account SET role='ADMIN' WHERE id=?").param(id).update();
        var data =
                mvc.perform(get(ADMIN).with(user(BOSS).roles("ADMIN")))
                        .andExpect(status().isOk())
                        .andReturn()
                        .getResponse()
                        .getContentAsByteArray();
        return LearningPathRepository.JSON.readTree(data).get(0).get("document").toString();
    }

    private void save(String doc, int revision, int expected) throws Exception {
        mvc.perform(
                        put(ADMIN + "/mobile")
                                .with(user(BOSS).roles("ADMIN"))
                                .with(csrf())
                                .contentType("application/json")
                                .content(
                                        "{\"revision\":" + revision + ",\"document\":" + doc + "}"))
                .andExpect(status().is(expected));
    }

    private void action(String command, int rev, int expected) throws Exception {
        mvc.perform(
                        post(ADMIN + "/mobile/actions")
                                .with(user(BOSS).roles("ADMIN"))
                                .with(csrf())
                                .contentType("application/json")
                                .content(
                                        "{\"revision\":"
                                                + rev
                                                + ",\"source\":1,\"action\":\""
                                                + command
                                                + "\"}"))
                .andExpect(status().is(expected));
    }

    @Test
    void revisionHistoryAndRoleBoundary() throws Exception {
        String doc = template();
        mvc.perform(get(ADMIN).with(user("author").roles("AUTHOR")))
                .andExpect(status().isForbidden());
        mvc.perform(get(ADMIN + "/resources").with(user(BOSS).roles("ADMIN")))
                .andExpect(status().isOk());
        save(doc, 0, 200);
        save(doc, 0, 409);
        assertThat(repo.read(null)).hasSize(20);
        action("PUBLISH", 1, 200);
        var published = repo.read(null);
        assertThat(published).hasSize(24);
        save(doc.replace("Java Backend", "Edited"), 2, 200);
        save(doc, 2, 409);
        assertThat(repo.read(null)).isEqualTo(published);
        action("RESTORE", 3, 200);
        action("PUBLISH", 4, 200);
        assertThat(repo.read(null)).isEqualTo(published);
        action("ARCHIVE", 5, 200);
        assertThat(repo.read(null)).hasSize(20);
        action("PUBLISH", 6, 200);
        assertThat(repo.read(null)).isEqualTo(published);
    }

    @Test
    void publishingRechecksVisibility() throws Exception {
        save(template(), 0, 200);
        jdbc.sql("UPDATE course SET published_at=NULL WHERE slug='nghe-java'").update();
        action("PUBLISH", 1, 400);
        assertThat(repo.read(null)).noneMatch(s -> s.track().equals("mobile"));
    }

    @Test
    void placementAndGoalArePrivateAndVersioned() throws Exception {
        save(template(), 0, 200);
        action("PUBLISH", 1, 200);
        String email = "placement@example.test";
        long uid = learner(email);
        var auth = user(email).roles("LEARNER");
        String test = ME + "/mobile/placement";
        rejectInvalidPlacement(email, test);
        mvc.perform(
                        post(test)
                                .with(auth)
                                .with(csrf())
                                .contentType("application/json")
                                .content("{\"revision\":2,\"answers\":[0,1,0,1]}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.score").value(4))
                .andExpect(jsonPath("$.level").value("senior"));
        mvc.perform(
                        put(ME + "/mobile/goal")
                                .with(auth)
                                .with(csrf())
                                .contentType("application/json")
                                .content("{\"level\":\"senior\"}"))
                .andExpect(status().isNoContent());
        assertThat(repo.read(uid)).filteredOn(CareerRepository.Stage::selected).hasSize(1);
        assertThat(repo.read(null)).allMatch(s -> s.score() == null && !s.selected());
        action("PUBLISH", 2, 200);
        assertThat(repo.read(uid)).allMatch(s -> s.score() == null);
    }

    private void rejectInvalidPlacement(String email, String test) throws Exception {
        var auth = user(email).roles("LEARNER");
        mvc.perform(get(test).with(auth))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.questions[0].answer").doesNotExist());
        mvc.perform(
                        post(test)
                                .with(auth)
                                .with(csrf())
                                .contentType("application/json")
                                .content("{\"revision\":1,\"answers\":[0,1,0,1]}"))
                .andExpect(status().isConflict());
        mvc.perform(
                        post(test)
                                .with(auth)
                                .with(csrf())
                                .contentType("application/json")
                                .content("{\"revision\":2,\"answers\":[-1,1,0,1]}"))
                .andExpect(status().isBadRequest());
    }

    private static final String TRANSFER = ADMIN + "/transfer/";

    private String export(String slug) throws Exception {
        return mvc.perform(
                        get(TRANSFER + "export")
                                .param("slug", slug)
                                .with(user(BOSS).roles("ADMIN")))
                .andExpect(status().isOk())
                .andReturn()
                .getResponse()
                .getContentAsString(java.nio.charset.StandardCharsets.UTF_8);
    }

    private tools.jackson.databind.JsonNode submit(String route, String data, int expected)
            throws Exception {
        var raw =
                mvc.perform(
                                post(TRANSFER + route)
                                        .contentType("application/json")
                                        .content(data)
                                        .with(csrf())
                                        .with(user(BOSS).roles("ADMIN")))
                        .andExpect(status().is(expected))
                        .andReturn()
                        .getResponse()
                        .getContentAsByteArray();
        return LearningPathRepository.JSON.readTree(raw);
    }

    private void removeDataFixture() {
        jdbc.sql("UPDATE course SET slug='previous-data' WHERE slug='nghe-data'").update();
        jdbc.sql("UPDATE career_track SET live=NULL WHERE slug='data'").update();
        jdbc.sql("DELETE FROM career_version WHERE slug='data'").update();
        jdbc.sql("DELETE FROM career_track WHERE slug='data'").update();
    }

    @Test
    void bundleRoundTripRebindsAndReusesWithoutTouchingProgress() throws Exception {
        template();
        long uid = learner("keep-progress@example.test");
        jdbc.sql(
                        "INSERT INTO lesson_progress SELECT ?,id,now(),now() FROM published_lesson WHERE course_slug='nghe-java'")
                .param(uid)
                .update();
        jdbc.sql("INSERT INTO career_goal(user_id,slug,level) VALUES (?,'java','fresher')")
                .param(uid)
                .update();
        var before = repo.read(uid);
        var data = export("");
        var payload = LearningPathRepository.JSON.readTree(data).get("payload").asString();
        assertThat(payload)
                .doesNotContain(
                        BOSS,
                        "keep-progress@example.test",
                        "password_hash",
                        "\"user_id\":",
                        "\"career_goal\":");
        assertThat(submit("preview", data, 200).get("summary").get("reused").asInt()).isEqualTo(80);
        removeDataFixture();
        var preview = submit("preview", data, 200);
        assertThat(preview.get("summary").get("lessons").asInt()).isEqualTo(16);
        var route = "confirm/" + preview.get("ticket").asString();
        submit(route, data, 200);
        assertThat(repo.read(uid)).noneMatch(stage -> stage.track().equals("data"));
        publishData();
        assertThat(repo.read(uid).stream().filter(s -> s.track().equals("java")).toList())
                .isEqualTo(before.stream().filter(s -> s.track().equals("java")).toList());
        var after = submit("preview", data, 200).get("summary");
        assertThat(after.get("conflicts").size()).isZero();
        assertThat(after.get("reused").asInt()).isEqualTo(80);
        submit(route, data, 409);
    }

    private void publishData() throws Exception {
        mvc.perform(
                        post(ADMIN + "/data/actions")
                                .contentType("application/json")
                                .content("{\"revision\":1,\"action\":\"PUBLISH\"}")
                                .with(user(BOSS).roles("ADMIN"))
                                .with(csrf()))
                .andExpect(status().isOk());
    }

    @Test
    void bundleRejectsTamperingAndUnauthorizedAccess() throws Exception {
        template();
        mvc.perform(get(TRANSFER + "export").with(user("author").roles("AUTHOR")))
                .andExpect(status().isForbidden());
        mvc.perform(
                        post(TRANSFER + "preview")
                                .with(user(BOSS).roles("ADMIN"))
                                .contentType("application/json")
                                .content("{}"))
                .andExpect(status().isForbidden());
        var data = export("java");
        assertThat(data).contains("Java Backend").doesNotContain("Python Backend");
        submit("preview", data.replace("Java Backend", "Broken"), 400);
    }

    @Test
    void transferConflictsAndStalePreviewNeverOverwrite() throws Exception {
        template();
        var data = export("java");
        jdbc.sql(
                        "UPDATE career_track SET draft=jsonb_set(draft,'{position}','123') WHERE slug='java'")
                .update();
        var ticket = submit("preview", data, 200).get("ticket").asString();
        jdbc.sql("UPDATE career_track SET revision=revision+1 WHERE slug='java'").update();
        var preview = submit("preview", data, 200);
        assertThat(preview.get("summary").get("tracks").get(0).get("action").asString())
                .isEqualTo("REPLACE");
        jdbc.sql(
                        "UPDATE lesson SET title='local edits' WHERE course_id=(SELECT id FROM course WHERE slug='nghe-java')")
                .update();
        assertThat(submit("preview", data, 200).get("summary").get("conflicts").size())
                .isGreaterThan(1);
        submit("confirm/" + ticket, data, 409);
    }

    @Test
    void allArchivedNeedExplicitConsentAndRemainPrivateUntilPublication() throws Exception {
        template();
        String data = export("");
        var uid = learner("goal@example.test");
        jdbc.sql("INSERT INTO career_goal(user_id,slug,level) VALUES (?,'java','junior')")
                .param(uid)
                .update();
        var before = repo.read(uid);
        jdbc.sql("INSERT INTO career_check(user_id,stage_id,item) VALUES (?,?,0)")
                .params(uid, before.getFirst().id())
                .update();
        jdbc.sql("UPDATE career_track SET archived=true").update();
        var preview = submit("preview", data, 200);
        var route = "confirm/" + preview.get("ticket").asString();
        assertThat(preview.get("summary").get("tracks").size()).isEqualTo(5);
        submit(route, data, 409);
        submit(route + "?resolve=java", data, 409);
        submit(
                route + "?resolve=data&resolve=devops&resolve=frontend&resolve=java&resolve=python",
                data,
                200);
        assertThat(repo.read(uid)).isEmpty();
        assertArchivedImportHistory();
        mvc.perform(
                        post(ADMIN + "/java/actions")
                                .with(user(BOSS).roles("ADMIN"))
                                .with(csrf())
                                .contentType("application/json")
                                .content("{\"revision\":2,\"action\":\"PUBLISH\"}"))
                .andExpect(status().isOk());
        var stages = repo.read(uid);
        assertThat(stages.getFirst().id()).isEqualTo(before.getFirst().id());
        assertThat(stages.getFirst().checked().getFirst()).isTrue();
        assertThat(stages.get(1).selected()).isTrue();
    }

    private void assertArchivedImportHistory() {
        assertThat(
                        jdbc.sql(
                                        "SELECT count(*) FROM career_track WHERE live IS NULL AND NOT archived")
                                .query(Integer.class)
                                .single())
                .isEqualTo(5);
        assertThat(
                        jdbc.sql("SELECT count(*) FROM career_version WHERE revision=1")
                                .query(Integer.class)
                                .single())
                .isEqualTo(5);
    }

    @Test
    void replaceDraftPreservesHistoryAndLive() throws Exception {
        template();
        var data = export("java");
        var live = repo.read(null);
        jdbc.sql(
                        "UPDATE career_track SET draft=jsonb_set(draft,'{position}','123'),revision=2 WHERE slug='java'")
                .update();
        jdbc.sql(
                        "INSERT INTO career_version(slug,revision,action,document) SELECT slug,revision,'SAVE',draft FROM career_track WHERE slug='java'")
                .update();
        var route = "confirm/" + submit("preview", data, 200).get("ticket").asString();
        submit(route, data, 409);
        submit(route + "?resolve=java", data, 200);
        assertThat(repo.read(null)).isEqualTo(live);
        assertThat(
                        jdbc.sql(
                                        "SELECT document->>'position' FROM career_version WHERE slug='java' AND revision=2")
                                .query(String.class)
                                .single())
                .isEqualTo("123");
        assertThat(
                        submit("preview", data, 200)
                                .get("summary")
                                .get("tracks")
                                .get(0)
                                .get("action")
                                .asString())
                .isEqualTo("SKIP");
    }

    private void purge(int revision, String confirmation, int statusCode) throws Exception {
        mvc.perform(
                        post(ADMIN + "/mobile/purge")
                                .with(user(BOSS).roles("ADMIN"))
                                .with(csrf())
                                .contentType("application/json")
                                .content(
                                        "{\"revision\":"
                                                + revision
                                                + ",\"confirmation\":\""
                                                + confirmation
                                                + "\"}"))
                .andExpect(status().is(statusCode));
    }

    @Test
    void onlyUnusedArchivedCanBePurged() throws Exception {
        String doc = template();
        save(doc, 0, 200);
        action("PUBLISH", 1, 200);
        purge(2, "mobile", 409);
        action("ARCHIVE", 2, 200);
        action("UNARCHIVE", 3, 200);
        assertThat(repo.read(null)).hasSize(20);
        action("ARCHIVE", 4, 200);
        purge(4, "mobile", 409);
        purge(5, "other", 400);
        mvc.perform(
                        post(ADMIN + "/mobile/purge")
                                .with(user("author").roles("AUTHOR"))
                                .with(csrf())
                                .contentType("application/json")
                                .content("{\"revision\":5,\"confirmation\":\"mobile\"}"))
                .andExpect(status().isForbidden());
        purge(5, "mobile", 204);
        assertThat(
                        jdbc.sql("SELECT count(*) FROM career_stage WHERE track='mobile'")
                                .query(Integer.class)
                                .single())
                .isZero();
        assertThat(repo.read(null)).hasSize(20);
        save(doc, 0, 200);
        action("PUBLISH", 1, 409);
        action("PUBLISH", 6, 200);
    }

    @Test
    void sharedProgressPreventsPurge() throws Exception {
        save(template(), 0, 200);
        action("ARCHIVE", 1, 200);
        var uid = learner("studying@example.test");
        jdbc.sql(
                        "INSERT INTO lesson_progress SELECT ?,id,now(),now() FROM published_lesson WHERE course_slug='nghe-java'")
                .param(uid)
                .update();
        purge(2, "mobile", 409);
        assertThat(
                        jdbc.sql("SELECT count(*) FROM lesson_progress WHERE user_id=?")
                                .param(uid)
                                .query(Integer.class)
                                .single())
                .isEqualTo(16);
    }

    @Test
    void checklistPreventsPurge() throws Exception {
        save(template(), 0, 200);
        action("PUBLISH", 1, 200);
        var uid = learner("checking@example.test");
        jdbc.sql(
                        "INSERT INTO career_check(user_id,stage_id,item) SELECT ?,id,0 FROM career_stage WHERE track='mobile'")
                .param(uid)
                .update();
        action("ARCHIVE", 2, 200);
        purge(3, "mobile", 409);
        assertThat(
                        jdbc.sql("SELECT count(*) FROM career_check WHERE user_id=?")
                                .param(uid)
                                .query(Integer.class)
                                .single())
                .isEqualTo(4);
    }
}
