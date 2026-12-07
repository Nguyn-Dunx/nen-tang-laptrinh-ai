package vn.edu.codelearn.platform.learning;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import vn.edu.codelearn.platform.common.ApiException;
import vn.edu.codelearn.platform.learning.LearningPathViews.Document;
import vn.edu.codelearn.platform.learning.LearningPathViews.Edge;
import vn.edu.codelearn.platform.learning.LearningPathViews.Resource;

final class LearningPathRules {

    private LearningPathRules() {}

    static void validate(Document document) {
        var ids = new HashSet<String>();
        for (var node : document.nodes()) {
            if (!ids.add(node.id())) {
                throw invalid("ROADMAP_DUPLICATE_NODE", Map.of("nodeId", node.id()));
            }
            if (!wellFormed(node.resource())) {
                throw invalid("ROADMAP_INVALID_RESOURCE", Map.of("nodeId", node.id()));
            }
        }
        validateEdges(ids, document.edges());
        validatePlacement(document.placement());
    }

    static int placementScore(Document document, LearningPathViews.Submit input) {
        var questions =
                document.placement().stream()
                        .collect(
                                Collectors.toMap(
                                        LearningPathViews.DraftQuestion::id, Function.identity()));
        var answered = new HashSet<String>();
        int correct = 0;
        for (var answer : input.answers()) {
            var question = questions.get(answer.questionId());
            if (question == null
                    || !answered.add(answer.questionId())
                    || question.choices().stream()
                            .noneMatch(choice -> choice.id().equals(answer.choiceId()))) {
                throw invalid("PLACEMENT_INVALID_ANSWERS", Map.of());
            }
            if (question.correctChoiceId().equals(answer.choiceId())) {
                correct++;
            }
        }
        if (answered.size() != questions.size()) {
            throw invalid("PLACEMENT_INVALID_ANSWERS", Map.of());
        }
        return correct * 100 / questions.size();
    }

    private static boolean wellFormed(Resource resource) {
        return switch (resource.type()) {
            case COURSE ->
                    resource.courseSlug() != null
                            && resource.lessonSlug() == null
                            && resource.exerciseId() == null;
            case LESSON ->
                    resource.courseSlug() != null
                            && resource.lessonSlug() != null
                            && resource.exerciseId() == null;
            case EXERCISE ->
                    resource.courseSlug() == null
                            && resource.lessonSlug() == null
                            && resource.exerciseId() != null;
        };
    }

    private static void validateEdges(Set<String> ids, List<Edge> edges) {
        var incoming = new HashMap<String, Integer>();
        var outgoing = new HashMap<String, List<String>>();
        ids.forEach(id -> incoming.put(id, 0));
        var seen = new HashSet<Edge>();
        for (var edge : edges) {
            if (!ids.contains(edge.fromNodeId())
                    || !ids.contains(edge.toNodeId())
                    || edge.fromNodeId().equals(edge.toNodeId())
                    || !seen.add(edge)) {
                throw invalid(
                        "ROADMAP_INVALID_EDGE",
                        Map.of("fromNodeId", edge.fromNodeId(), "toNodeId", edge.toNodeId()));
            }
            incoming.compute(edge.toNodeId(), (key, value) -> value + 1);
            outgoing.computeIfAbsent(edge.fromNodeId(), key -> new ArrayList<>())
                    .add(edge.toNodeId());
        }
        checkAcyclic(incoming, outgoing);
    }

    private static void checkAcyclic(
            Map<String, Integer> incoming, Map<String, List<String>> outgoing) {
        var ready = new ArrayDeque<String>();
        incoming.forEach(
                (id, degree) -> {
                    if (degree == 0) {
                        ready.add(id);
                    }
                });
        int processed = 0;
        while (!ready.isEmpty()) {
            String id = ready.remove();
            processed++;
            for (String successor : outgoing.getOrDefault(id, List.of())) {
                if (incoming.compute(successor, (key, degree) -> degree - 1) == 0) {
                    ready.add(successor);
                }
            }
        }
        if (processed != incoming.size()) {
            String id =
                    incoming.entrySet().stream()
                            .filter(entry -> entry.getValue() > 0)
                            .map(Map.Entry::getKey)
                            .sorted()
                            .findFirst()
                            .orElseThrow();
            throw invalid("ROADMAP_CYCLE", Map.of("nodeId", id));
        }
    }

    private static void validatePlacement(List<LearningPathViews.DraftQuestion> questions) {
        var ids = new HashSet<String>();
        for (var question : questions) {
            var choices =
                    question.choices().stream()
                            .map(LearningPathViews.Choice::id)
                            .collect(Collectors.toSet());
            if (!ids.add(question.id())
                    || choices.size() != question.choices().size()
                    || !choices.contains(question.correctChoiceId())) {
                throw invalid("ROADMAP_INVALID_QUESTION", Map.of("questionId", question.id()));
            }
        }
    }

    private static ApiException invalid(String code, Map<String, Object> details) {
        return new ApiException(HttpStatus.BAD_REQUEST, code, details);
    }
}
