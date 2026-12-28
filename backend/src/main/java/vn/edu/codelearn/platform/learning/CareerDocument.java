package vn.edu.codelearn.platform.learning;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import vn.edu.codelearn.platform.common.ApiException;

record CareerDocument(
        @NotBlank @Size(max = 80) String name,
        @NotNull @Size(max = 600) String summary,
        @Min(1) @Max(9999) int position,
        @NotNull
                @Pattern(
                        regexp =
                                "java|javascript|python|data|linux|sql|git|css|html|algorithm|http|code")
                String cover,
        @NotNull @Size(min = 4, max = 4) List<@NotNull @Valid Stage> stages,
        @NotNull @Size(max = 30) List<@NotNull @Valid Question> questions) {
    static final Set<String> LEVELS = Set.of("fresher", "junior", "middle", "senior");

    record Stage(
            @NotBlank String level,
            @NotNull @Size(max = 80) String label,
            @NotNull @Size(max = 80) String experience,
            @NotNull @Size(max = 200) String title,
            @NotNull @Size(max = 1500) String goal,
            @NotNull @Size(max = 250) String project,
            @NotNull @Size(min = 2, max = 2) List<@NotNull @Size(max = 600) String> checks,
            @Positive Long labId,
            @NotNull @Size(max = 40) List<@NotNull @Valid Skill> skills) {}

    record Skill(
            @NotNull @Size(max = 200) String title,
            @NotNull @Size(max = 1200) String description,
            @Positive Long lessonId,
            boolean mandatory,
            boolean needsQuiz,
            @Positive Long exerciseId) {}

    record Question(
            @NotNull @Size(max = 500) String prompt,
            @NotNull @Size(min = 2, max = 5) List<@NotNull @Size(max = 240) String> choices,
            @NotNull @Min(0) Integer answer) {}

    void validateStructure() {
        if (!stages.stream().map(Stage::level).collect(Collectors.toSet()).equals(LEVELS))
            throw invalid();
    }

    void validatePublication() {
        validateStructure();
        if (summary.isBlank()
                || questions.size() < 3
                || questions.stream().map(q -> q.prompt().strip()).distinct().count()
                        != questions.size()) throw invalid();
        for (var q : questions) {
            if (q.prompt().isBlank()
                    || q.answer() >= q.choices().size()
                    || q.choices().stream().anyMatch(String::isBlank)
                    || q.choices().stream().map(String::strip).distinct().count()
                            != q.choices().size()) throw invalid();
        }
        Set<Long> lessons = new HashSet<>();
        Set<Long> labs = new HashSet<>();
        Set<String> labels = new HashSet<>();
        for (var s : stages) {
            if (!labels.add(s.label().strip())
                    || s.label().isBlank()
                    || s.experience().isBlank()
                    || s.title().isBlank()
                    || s.goal().isBlank()
                    || s.project().isBlank()
                    || s.checks().stream().anyMatch(String::isBlank)
                    || s.skills().stream().noneMatch(Skill::mandatory)
                    || (s.labId() != null && !labs.add(s.labId()))) throw invalid();
            for (var k : s.skills()) {
                if (k.lessonId() == null
                        || !lessons.add(k.lessonId())
                        || k.title().isBlank()
                        || k.description().isBlank()
                        || (k.exerciseId() != null && !labs.add(k.exerciseId()))) throw invalid();
            }
        }
    }

    static ApiException invalid() {
        return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_CAREER");
    }
}
