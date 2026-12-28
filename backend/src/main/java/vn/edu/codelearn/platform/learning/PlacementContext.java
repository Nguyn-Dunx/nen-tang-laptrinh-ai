package vn.edu.codelearn.platform.learning;

import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

@Component
public class PlacementContext {
    private final JdbcClient jdbc;

    PlacementContext(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<String> latestLevel(long learner, String courseSlug) {
        var career =
                jdbc.sql(
                                """
            SELECT dest.label FROM career_attempt a
            JOIN career_track t ON t.slug=a.slug AND NOT t.archived AND t.live=a.revision
            JOIN career_stage dest ON dest.track=t.slug AND dest.level=a.level
            WHERE a.user_id=? AND EXISTS (SELECT FROM career_stage s
              JOIN career_skill k ON k.stage_id=s.id JOIN published_lesson l ON l.id=k.lesson_id
              WHERE s.track=t.slug AND l.course_slug=?)
            ORDER BY a.id DESC LIMIT 1
            """)
                        .params(learner, courseSlug)
                        .query(String.class)
                        .optional();
        if (career.isPresent()) return career;
        return jdbc.sql(
                        """
            SELECT a.recommended_level
            FROM learning_path_placement_attempt a
            JOIN learning_path p ON p.id=a.path_id AND p.published_revision=a.revision
            JOIN learning_path_release r ON r.path_id=a.path_id AND r.revision=a.revision
            WHERE a.user_id=? AND EXISTS (
              SELECT 1 FROM jsonb_array_elements(r.document->'nodes') n
              WHERE n->'resource'->>'courseSlug'=?)
            ORDER BY a.submitted_at DESC,a.id DESC LIMIT 1
            """)
                .params(learner, courseSlug)
                .query(String.class)
                .optional();
    }
}
