package vn.edu.codelearn.platform.learning;

import java.sql.Types;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import vn.edu.codelearn.platform.learning.LearningPathViews.Node;
import vn.edu.codelearn.platform.learning.LearningPathViews.NodeProgress;
import vn.edu.codelearn.platform.learning.LearningPathViews.ProgressStatus;

@Repository
class LearningPathResources {

    private static final String NODES =
            "jsonb_to_recordset(CAST(:nodes AS jsonb)) AS node(id text, resource jsonb)";
    private static final String LOOKUP =
            """
            WITH targets AS (
                SELECT node.id, node.resource->>'type' AS kind, node.resource->>'courseSlug' AS course_slug,
                       node.resource->>'lessonSlug' AS lesson_slug, (node.resource->>'exerciseId')::bigint AS exercise_id
                FROM jsonb_to_recordset(CAST(:nodes AS jsonb)) AS node(id text, resource jsonb)
            )
            SELECT t.id,
                   CASE t.kind WHEN 'COURSE' THEN c.id IS NOT NULL
                        WHEN 'LESSON' THEN l.id IS NOT NULL ELSE visible_exercise.id IS NOT NULL END AS visible,
                   CASE t.kind WHEN 'COURSE' THEN COALESCE(course_facts.started, false)
                        WHEN 'LESSON' THEN progress.lesson_id IS NOT NULL
                        ELSE COALESCE(grades.started, false) END AS started,
                   CASE t.kind WHEN 'COURSE' THEN COALESCE(course_facts.percent, 0)
                        WHEN 'LESSON' THEN CASE WHEN progress.completed_at IS NULL THEN 0 ELSE 100 END
                        ELSE CASE WHEN grades.accepted THEN 100 ELSE 0 END END AS percent
            FROM targets t
            LEFT JOIN course c ON t.kind = 'COURSE' AND c.slug = t.course_slug AND c.published_at IS NOT NULL
            LEFT JOIN published_lesson l ON t.kind = 'LESSON' AND l.course_slug = t.course_slug AND l.slug = t.lesson_slug
            LEFT JOIN exercise e ON t.kind = 'EXERCISE' AND e.id = t.exercise_id
            LEFT JOIN published_lesson visible_exercise ON visible_exercise.id = e.lesson_id
            LEFT JOIN lesson_progress progress ON progress.lesson_id = l.id AND progress.user_id = :userId
            LEFT JOIN LATERAL (
                SELECT count(p.lesson_id) > 0 AS started,
                       (100 * count(p.completed_at) / NULLIF(count(pl.id), 0))::int AS percent
                FROM published_lesson pl
                LEFT JOIN lesson_progress p ON p.lesson_id = pl.id AND p.user_id = :userId
                WHERE pl.course_id = c.id AND CAST(:userId AS bigint) IS NOT NULL
            ) course_facts ON c.id IS NOT NULL
            LEFT JOIN LATERAL (
                SELECT count(*) > 0 AS started, bool_or(s.verdict = 'ACCEPTED') AS accepted
                FROM submission s WHERE s.exercise_id = e.id AND s.user_id = :userId
            ) grades ON visible_exercise.id IS NOT NULL
            """;

    private final JdbcClient jdbc;

    LearningPathResources(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    Map<String, NodeProgress> states(List<Node> nodes, Long userId) {
        if (nodes.isEmpty()) {
            return Map.of();
        }
        return jdbc
                .sql(LOOKUP)
                .param("nodes", LearningPathRepository.JSON.writeValueAsString(nodes))
                .param("userId", userId, Types.BIGINT)
                .query(
                        (row, index) ->
                                classify(
                                        row.getString("id"),
                                        row.getBoolean("visible"),
                                        row.getBoolean("started"),
                                        row.getInt("percent")))
                .stream()
                .collect(Collectors.toMap(NodeProgress::nodeId, Function.identity()));
    }

    Optional<String> changedIdentity(long pathId, List<Node> nodes) {
        return jdbc.sql(
                        "SELECT node.id FROM "
                                + NODES
                                + """
                JOIN learning_path_node_identity identity
                    ON identity.path_id = :path AND identity.node_id = node.id
                WHERE node.resource <> identity.resource ORDER BY node.id LIMIT 1
                """)
                .param("nodes", LearningPathRepository.JSON.writeValueAsString(nodes))
                .param("path", pathId)
                .query(String.class)
                .optional();
    }

    void rememberIdentities(long pathId, List<Node> nodes) {
        jdbc.sql(
                        """
                INSERT INTO learning_path_node_identity (path_id, node_id, resource)
                SELECT :path, node.id, node.resource FROM
                """
                                + NODES
                                + " ON CONFLICT (path_id, node_id) DO NOTHING")
                .param("path", pathId)
                .param("nodes", LearningPathRepository.JSON.writeValueAsString(nodes))
                .update();
    }

    private NodeProgress classify(String id, boolean visible, boolean started, int percent) {
        if (!visible) {
            return new NodeProgress(id, 0, ProgressStatus.UNAVAILABLE);
        }
        if (percent == 100) {
            return new NodeProgress(id, percent, ProgressStatus.COMPLETED);
        }
        return new NodeProgress(
                id, percent, started ? ProgressStatus.IN_PROGRESS : ProgressStatus.NOT_STARTED);
    }
}
