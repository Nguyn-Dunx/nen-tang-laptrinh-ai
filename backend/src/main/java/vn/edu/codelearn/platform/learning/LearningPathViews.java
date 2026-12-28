package vn.edu.codelearn.platform.learning;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.time.OffsetDateTime;
import java.util.List;
import org.hibernate.validator.constraints.CodePointLength;

final class LearningPathViews {

    static final String KEY = "[A-Za-z0-9_-]{1,80}";
    static final String SLUG = "[a-z0-9]+(?:-[a-z0-9]+)*";

    private LearningPathViews() {}

    enum Level {
        BEGINNER,
        FOUNDATION,
        INTERMEDIATE,
        ADVANCED,
        SENIOR
    }

    enum ResourceType {
        COURSE,
        LESSON,
        EXERCISE
    }

    enum ProgressStatus {
        SKIPPED,
        NOT_STARTED,
        IN_PROGRESS,
        COMPLETED,
        UNAVAILABLE
    }

    record Resource(
            @NotNull ResourceType type,
            @Size(max = 100) @Pattern(regexp = SLUG) String courseSlug,
            @Size(max = 100) @Pattern(regexp = SLUG) String lessonSlug,
            @Positive Long exerciseId) {}

    record Node(
            @NotBlank @Pattern(regexp = KEY) String id,
            @NotNull Level level,
            @NotBlank @CodePointLength(max = 200) String title,
            @NotNull @CodePointLength(max = 600) String description,
            @NotNull @Min(0) Integer position,
            @Min(-100_000) @Max(100_000) Double x,
            @Min(-100_000) @Max(100_000) Double y,
            @NotNull @Valid Resource resource,
            @Min(1) @Max(6000) Integer durationMinutes) {}

    record Edge(
            @NotBlank @Pattern(regexp = KEY) String fromNodeId,
            @NotBlank @Pattern(regexp = KEY) String toNodeId) {}

    record Choice(
            @NotBlank @Pattern(regexp = KEY) String id,
            @NotBlank @CodePointLength(max = 200) String label) {}

    record DraftQuestion(
            @NotBlank @Pattern(regexp = KEY) String id,
            @NotBlank @CodePointLength(max = 300) String prompt,
            @NotNull @Size(min = 2, max = 6) List<@NotNull @Valid Choice> choices,
            @NotBlank @Pattern(regexp = KEY) String correctChoiceId) {}

    record Question(String id, String prompt, List<Choice> choices) {}

    record Create(
            @NotBlank @Size(max = 100) @Pattern(regexp = SLUG) String slug,
            @NotBlank @CodePointLength(max = 200) String title,
            @NotBlank @CodePointLength(max = 1000) String description) {}

    record Save(
            @NotNull @Positive Long revision,
            @NotBlank @CodePointLength(max = 200) String title,
            @NotBlank @CodePointLength(max = 1000) String description,
            @NotNull @Size(max = 100) List<@NotNull @Valid Node> nodes,
            @NotNull @Size(max = 250) List<@NotNull @Valid Edge> edges,
            @NotNull @Size(max = 25) List<@NotNull @Valid DraftQuestion> placement) {

        Document document() {
            return new Document(title.strip(), description.strip(), nodes, edges, placement);
        }
    }

    record Revision(@NotNull @Positive Long revision) {}

    record Answer(
            @NotBlank @Pattern(regexp = KEY) String questionId,
            @NotBlank @Pattern(regexp = KEY) String choiceId) {}

    record Submit(
            @NotNull @Positive Long version,
            @NotNull @Size(max = 25) List<@NotNull @Valid Answer> answers) {}

    record Document(
            String title,
            String description,
            List<Node> nodes,
            List<Edge> edges,
            List<DraftQuestion> placement) {}

    record DraftRow(
            long id, String slug, long revision, Long publishedRevision, Document document) {}

    record Release(
            long id, String slug, long version, Document document, OffsetDateTime publishedAt) {}

    record Draft(
            long id,
            String slug,
            long revision,
            Long publishedRevision,
            String title,
            String description,
            List<Node> nodes,
            List<Edge> edges,
            List<DraftQuestion> placement,
            List<String> unavailableNodeIds) {

        static Draft from(DraftRow row, List<String> unavailableNodeIds) {
            var doc = row.document();
            return new Draft(
                    row.id(),
                    row.slug(),
                    row.revision(),
                    row.publishedRevision(),
                    doc.title(),
                    doc.description(),
                    doc.nodes(),
                    doc.edges(),
                    doc.placement(),
                    unavailableNodeIds);
        }
    }

    record PublicNode(
            String id,
            Level level,
            String title,
            String description,
            int position,
            Double x,
            Double y,
            Resource resource,
            Integer durationMinutes,
            boolean available) {

        static PublicNode from(Node node, boolean available) {
            return new PublicNode(
                    node.id(),
                    node.level(),
                    node.title(),
                    node.description(),
                    node.position(),
                    node.x(),
                    node.y(),
                    node.resource(),
                    node.durationMinutes(),
                    available);
        }
    }

    record Path(
            long id,
            String slug,
            String title,
            String description,
            long version,
            OffsetDateTime publishedAt,
            List<Level> levels,
            List<PublicNode> nodes,
            List<Edge> edges,
            boolean hasPlacement) {}

    record Item(
            long id,
            String slug,
            String title,
            String description,
            long version,
            OffsetDateTime publishedAt) {}

    record DraftItem(long id, String slug, String title, long revision, Long publishedRevision) {}

    record Page<T>(List<T> items, int page, int size, long totalElements) {}

    record Placement(long pathId, long version, List<Question> questions) {}

    enum ChoiceStatus {
        AUTO,
        SKIPPED,
        IN_PROGRESS
    }

    record Mark(@NotNull @Positive Long version, @NotNull ChoiceStatus status) {}

    record Resume(String slug, String nodeId, String title) {}

    record NodeProgress(String nodeId, int percent, ProgressStatus status) {}

    record Progress(long pathId, long version, int percent, List<NodeProgress> nodes) {}

    record PlacementAttempt(
            long id,
            long version,
            int percent,
            Level recommendedLevel,
            String startNodeId,
            OffsetDateTime submittedAt) {}
}
