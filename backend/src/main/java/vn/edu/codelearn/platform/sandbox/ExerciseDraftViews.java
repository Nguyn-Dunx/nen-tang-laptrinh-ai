package vn.edu.codelearn.platform.sandbox;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.time.OffsetDateTime;
import java.util.List;
import org.hibernate.validator.constraints.CodePointLength;

final class ExerciseDraftViews {

    private ExerciseDraftViews() {}

    enum Difficulty {
        EASY,
        MEDIUM,
        HARD
    }

    record TestCase(
            @NotNull @CodePointLength(max = 4096) String stdin,
            @NotNull @CodePointLength(max = 4096) String expectedOutput,
            @JsonProperty("public") @NotNull Boolean isPublic,
            @NotNull @Min(1) @Max(100) Integer weight) {}

    record Content(
            @NotBlank @CodePointLength(max = 200) String title,
            @NotNull Difficulty difficulty,
            @NotBlank @CodePointLength(max = 10_000) String statementMarkdown,
            @NotNull @CodePointLength(max = 16_000) String starterCode,
            @CodePointLength(max = 16_000) String referenceSolution,
            @NotNull @Min(1) @Max(1000) Integer maxScore,
            @NotNull @Size(max = 20) List<@NotNull @Valid TestCase> testCases) {

        @Override
        public String toString() {
            return "ExerciseDraftContent[redacted]";
        }
    }

    record Update(@NotNull @Positive Long revision, @NotNull @Valid Content content) {}

    record Revision(@NotNull @Positive Long revision) {}

    record Draft(
            long id, long revision, Long exerciseId, OffsetDateTime publishedAt, Content content) {}

    record Item(
            long id, long revision, String title, Long exerciseId, OffsetDateTime publishedAt) {}

    record Page(List<Item> items, int page, int size, long totalElements) {}
}
