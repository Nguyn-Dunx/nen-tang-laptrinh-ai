package vn.edu.codelearn.platform.learning;

import java.util.Comparator;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.codelearn.platform.common.ApiException;
import vn.edu.codelearn.platform.identity.CurrentUser;
import vn.edu.codelearn.platform.learning.LearningPathViews.Draft;
import vn.edu.codelearn.platform.learning.LearningPathViews.DraftRow;
import vn.edu.codelearn.platform.learning.LearningPathViews.Level;
import vn.edu.codelearn.platform.learning.LearningPathViews.Node;
import vn.edu.codelearn.platform.learning.LearningPathViews.NodeProgress;
import vn.edu.codelearn.platform.learning.LearningPathViews.Page;
import vn.edu.codelearn.platform.learning.LearningPathViews.PlacementAttempt;
import vn.edu.codelearn.platform.learning.LearningPathViews.ProgressStatus;
import vn.edu.codelearn.platform.learning.LearningPathViews.Release;

@Service
class LearningPathService {

    private static final Comparator<Node> NODE_ORDER =
            Comparator.comparing(Node::level)
                    .thenComparingInt(Node::position)
                    .thenComparing(Node::id);

    private final LearningPathRepository paths;
    private final LearningPathResources resources;
    private final CurrentUser currentUser;

    LearningPathService(
            LearningPathRepository paths,
            LearningPathResources resources,
            CurrentUser currentUser) {
        this.paths = paths;
        this.resources = resources;
        this.currentUser = currentUser;
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    Page<LearningPathViews.Item> list(int page, int size) {
        return paths.listPublic(page, size);
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    LearningPathViews.Path read(String slug) {
        return publicView(published(slug));
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    Page<LearningPathViews.DraftItem> listDrafts(int page, int size) {
        adminId();
        return paths.listDrafts(page, size);
    }

    @Transactional
    Draft create(LearningPathViews.Create input) {
        adminId();
        var empty =
                new LearningPathViews.Document(
                        input.title().strip(),
                        input.description().strip(),
                        List.of(),
                        List.of(),
                        List.of());
        long id =
                paths.insert(input.slug(), empty)
                        .orElseThrow(
                                () -> new ApiException(HttpStatus.CONFLICT, "ROADMAP_SLUG_TAKEN"));
        return Draft.from(draft(id, false), List.of());
    }

    @Transactional(readOnly = true)
    Draft readDraft(long id) {
        adminId();
        return draftView(draft(id, false));
    }

    @Transactional
    Draft save(long id, LearningPathViews.Save input) {
        adminId();
        requireVersion(draft(id, true).revision(), input.revision());
        var document = input.document();
        LearningPathRules.validate(document);
        requireStableIds(id, document.nodes());
        paths.save(id, document);
        return draftView(draft(id, false));
    }

    @Transactional
    LearningPathViews.Path publish(long id, long expected) {
        long admin = adminId();
        var draft = draft(id, true);
        requireVersion(draft.revision(), expected);
        if (Long.valueOf(expected).equals(draft.publishedRevision())) {
            return publicView(published(id));
        }
        var nodes = draft.document().nodes();
        if (nodes.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "ROADMAP_EMPTY");
        }
        requireStableIds(id, nodes);
        unavailableNodeIds(nodes).stream()
                .findFirst()
                .ifPresent(
                        nodeId -> {
                            throw new ApiException(
                                    HttpStatus.CONFLICT,
                                    "ROADMAP_RESOURCE_UNAVAILABLE",
                                    Map.of("nodeId", nodeId));
                        });
        resources.rememberIdentities(id, nodes);
        paths.release(draft, admin);
        return publicView(published(id));
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    LearningPathViews.Placement placement(String slug) {
        var release = published(slug);
        requirePlacement(release);
        var publicQuestions =
                release.document().placement().stream()
                        .map(
                                question ->
                                        new LearningPathViews.Question(
                                                question.id(),
                                                question.prompt(),
                                                question.choices()))
                        .toList();
        return new LearningPathViews.Placement(release.id(), release.version(), publicQuestions);
    }

    @Transactional
    PlacementAttempt submitPlacement(long pathId, LearningPathViews.Submit input) {
        long learner = currentUser.id();
        paths.lockPlacementVersion(pathId);
        var release = published(pathId);
        requireVersion(release.version(), input.version());
        requirePlacement(release);
        int percent = LearningPathRules.placementScore(release.document(), input);
        Level level = Level.values()[Math.min(percent / 20, Level.values().length - 1)];
        String start = recommendedStart(release, level);
        return paths.insertAttempt(pathId, release.version(), learner, percent, level, start);
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    Page<PlacementAttempt> attempts(long id, int page, int size) {
        long learner = currentUser.id();
        published(id);
        return paths.attempts(id, learner, page, size);
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    PlacementAttempt attempt(long id, long attemptId) {
        long learner = currentUser.id();
        published(id);
        return paths.attempt(id, learner, attemptId)
                .orElseThrow(
                        () ->
                                new ApiException(
                                        HttpStatus.NOT_FOUND, "PLACEMENT_ATTEMPT_NOT_FOUND"));
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    LearningPathViews.Progress progress(long id) {
        long learner = currentUser.id();
        var release = published(id);
        var state = resources.states(release.document().nodes(), learner);
        var choices = paths.choices(learner, id);
        var nodes =
                release.document().nodes().stream()
                        .sorted(NODE_ORDER)
                        .map(node -> state.get(node.id()))
                        .map(n -> applyChoice(n, choices.get(n.nodeId())))
                        .toList();
        int percent =
                (int)
                        nodes.stream()
                                .filter(node -> node.status() != ProgressStatus.UNAVAILABLE)
                                .mapToInt(NodeProgress::percent)
                                .average()
                                .orElse(0);
        return new LearningPathViews.Progress(id, release.version(), percent, nodes);
    }

    private NodeProgress applyChoice(NodeProgress node, ProgressStatus choice) {
        if (choice == null
                || node.status() == ProgressStatus.COMPLETED
                || node.status() == ProgressStatus.UNAVAILABLE) return node;
        return new NodeProgress(node.nodeId(), node.percent(), choice);
    }

    @Transactional
    LearningPathViews.Progress mark(long id, String node, LearningPathViews.Mark input) {
        long learner = currentUser.id();
        paths.lockPlacementVersion(id);
        var release = published(id);
        requireVersion(release.version(), input.version());
        if (release.document().nodes().stream().noneMatch(n -> n.id().equals(node)))
            throw notFound();
        paths.mark(learner, id, node, input.status());
        return progress(id);
    }

    java.util.List<LearningPathViews.Resume> resume() {
        return paths.resume(currentUser.id());
    }

    private LearningPathViews.Path publicView(Release release) {
        var doc = release.document();
        var status = resources.states(doc.nodes(), null);
        var nodes =
                doc.nodes().stream()
                        .sorted(NODE_ORDER)
                        .map(
                                node ->
                                        LearningPathViews.PublicNode.from(
                                                node,
                                                status.get(node.id()).status()
                                                        != ProgressStatus.UNAVAILABLE))
                        .toList();
        return new LearningPathViews.Path(
                release.id(),
                release.slug(),
                doc.title(),
                doc.description(),
                release.version(),
                release.publishedAt(),
                List.of(Level.values()),
                nodes,
                doc.edges(),
                !doc.placement().isEmpty());
    }

    private String recommendedStart(Release release, Level recommended) {
        var states = resources.states(release.document().nodes(), null);
        var available =
                release.document().nodes().stream()
                        .sorted(NODE_ORDER)
                        .filter(
                                node ->
                                        states.get(node.id()).status()
                                                != ProgressStatus.UNAVAILABLE)
                        .toList();
        var suitable =
                available.stream()
                        .filter(node -> node.level().ordinal() <= recommended.ordinal())
                        .toList();
        if (suitable.isEmpty()) {
            return available.isEmpty() ? null : available.getFirst().id();
        }
        Level closest = suitable.getLast().level();
        return suitable.stream()
                .filter(node -> node.level() == closest)
                .findFirst()
                .orElseThrow()
                .id();
    }

    private void requirePlacement(Release release) {
        if (release.document().placement().isEmpty()) {
            throw new ApiException(HttpStatus.NOT_FOUND, "PLACEMENT_NOT_AVAILABLE");
        }
    }

    private void requireStableIds(long pathId, List<Node> nodes) {
        resources
                .changedIdentity(pathId, nodes)
                .ifPresent(
                        nodeId -> {
                            throw new ApiException(
                                    HttpStatus.CONFLICT,
                                    "ROADMAP_NODE_RESOURCE_CHANGED",
                                    Map.of("nodeId", nodeId));
                        });
    }

    private void requireVersion(long actual, long expected) {
        if (actual != expected) {
            throw new ApiException(
                    HttpStatus.CONFLICT,
                    "ROADMAP_REVISION_CONFLICT",
                    Map.of("currentRevision", actual));
        }
    }

    private Draft draftView(DraftRow row) {
        return Draft.from(row, unavailableNodeIds(row.document().nodes()));
    }

    private List<String> unavailableNodeIds(List<Node> nodes) {
        if (nodes.isEmpty()) {
            return List.of();
        }
        return resources.states(nodes, null).values().stream()
                .filter(node -> node.status() == ProgressStatus.UNAVAILABLE)
                .map(NodeProgress::nodeId)
                .sorted()
                .toList();
    }

    private DraftRow draft(long id, boolean lock) {
        return paths.findDraft(id, lock).orElseThrow(this::notFound);
    }

    private Release published(long id) {
        return paths.publishedById(id).orElseThrow(this::notFound);
    }

    private Release published(String slug) {
        return paths.publishedBySlug(slug).orElseThrow(this::notFound);
    }

    private ApiException notFound() {
        return new ApiException(HttpStatus.NOT_FOUND, "ROADMAP_NOT_FOUND");
    }

    private long adminId() {
        var actor = currentUser.actor();
        if (!actor.admin()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN");
        }
        return actor.id();
    }
}
