package vn.edu.codelearn.platform.learning;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class CareerPlacement {
    record Question(String prompt, List<String> choices) {}

    record Test(int revision, List<Question> questions) {}

    record Answers(
            @Positive int revision,
            @NotNull @Size(min = 1, max = 30) List<@NotNull Integer> answers) {}

    record Result(int score, int total, String level) {}

    record Target(@NotBlank String level) {}

    private record Live(int revision, CareerDocument doc) {}

    private final JdbcClient jdbc;

    CareerPlacement(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    private Live live(String slug) {
        return jdbc.sql(
                        """
   SELECT t.live,v.document FROM career_track t JOIN career_version v ON t.slug=v.slug AND t.live=v.revision
   WHERE t.slug=? AND NOT t.archived FOR SHARE OF t
   """)
                .param(slug)
                .query(
                        (r, i) ->
                                new Live(
                                        r.getInt("live"),
                                        LearningPathRepository.JSON.readValue(
                                                r.getString("document"), CareerDocument.class)))
                .optional()
                .orElseThrow(CareerEditor::missing);
    }

    Test test(String slug) {
        var data = live(slug);
        return new Test(
                data.revision(),
                data.doc().questions().stream()
                        .map(q -> new Question(q.prompt(), q.choices()))
                        .toList());
    }

    @Transactional
    Result submit(long user, String slug, Answers input) {
        var data = live(slug);
        if (data.revision() != input.revision()) throw CareerEditor.conflict();
        var questions = data.doc().questions();
        int total = questions.size();
        if (input.answers().size() != total) throw CareerDocument.invalid();
        int score = 0;
        for (int i = 0; i < total; i++) {
            var q = questions.get(i);
            int choice = input.answers().get(i);
            if (choice < 0 || choice >= q.choices().size()) throw CareerDocument.invalid();
            if (choice == q.answer()) score++;
        }
        String level = data.doc().stages().get(score * 4 / (total + 1)).level();
        jdbc.sql(
                        "INSERT INTO career_attempt(user_id,slug,revision,score,total,level) VALUES (?,?,?,?,?,?)")
                .params(user, slug, data.revision(), score, total, level)
                .update();
        return new Result(score, total, level);
    }

    @Transactional
    void goal(long user, String slug, String level) {
        live(slug);
        if (!jdbc.sql(
                        """
  SELECT EXISTS(SELECT FROM career_stage s JOIN career_skill k ON s.id=k.stage_id JOIN published_lesson l ON k.lesson_id=l.id
  WHERE s.track=? AND s.level=?)
 """)
                .params(slug, level)
                .query(Boolean.class)
                .single()) throw CareerEditor.missing();
        jdbc.sql(
                        """
 INSERT INTO career_goal(user_id,slug,level) VALUES (?,?,?) ON CONFLICT(user_id)
 DO UPDATE SET slug=excluded.slug,level=excluded.level
 """)
                .params(user, slug, level)
                .update();
    }
}
