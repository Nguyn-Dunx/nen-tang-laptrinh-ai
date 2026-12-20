package vn.edu.codelearn.platform.learning;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;
import vn.edu.codelearn.platform.common.ApiException;

@Component
public class QuizBank {
    private final JdbcClient jdbc;
    private final JsonMapper json;

    public QuizBank(JdbcClient jdbc, JsonMapper json) {
        this.jdbc = jdbc;
        this.json = json;
    }

    public record Question(
            @NotBlank @Size(max = 500) String prompt,
            @NotNull @Size(min = 2, max = 5) List<@NotBlank @Size(max = 300) String> choices,
            @NotNull Integer correctIndex,
            @NotBlank @Size(max = 1000) String explanation) {
        public void validate() {
            if (correctIndex < 0
                    || correctIndex >= choices.size()
                    || choices.stream().map(String::strip).collect(Collectors.toSet()).size()
                            != choices.size()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "QUIZ_INVALID_CHOICES");
            }
        }
    }

    public Long latest(long lessonId) {
        return jdbc.sql(
                        "SELECT id FROM lesson_quiz WHERE lesson_id=:lesson ORDER BY id DESC LIMIT 1")
                .param("lesson", lessonId)
                .query(Long.class)
                .optional()
                .orElse(null);
    }

    public long publish(long lessonId, List<Question> questions) {
        return jdbc.sql(
                        """
            INSERT INTO lesson_quiz(lesson_id, questions) VALUES (:lesson,CAST(:questions AS jsonb)) RETURNING id
            """)
                .param("lesson", lessonId)
                .param("questions", json.writeValueAsString(questions))
                .query(Long.class)
                .single();
    }
}
