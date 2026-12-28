package vn.edu.codelearn.platform.learning;

import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.json.JsonMapper;
import vn.edu.codelearn.platform.learning.CareerBundle.Course;
import vn.edu.codelearn.platform.learning.CareerBundle.Exercise;
import vn.edu.codelearn.platform.learning.CareerBundle.Lesson;
import vn.edu.codelearn.platform.learning.CareerBundle.Page;
import vn.edu.codelearn.platform.learning.CareerBundle.Task;
import vn.edu.codelearn.platform.learning.CareerBundle.Track;

@Repository
class CareerTransferStore {
    private static final JsonMapper JSON = LearningPathRepository.JSON;
    private final JdbcClient jdbc;
    private final QuizBank bank;

    CareerTransferStore(JdbcClient jdbc, QuizBank bank) {
        this.jdbc = jdbc;
        this.bank = bank;
    }

    private static final String PAGES =
            """
 SELECT l.id,l.course_slug,c.title AS course_title,c.summary,c.study_level,l.slug,l.title,l.position,l.body_markdown,
 (SELECT questions FROM lesson_quiz WHERE lesson_id=l.id ORDER BY id DESC LIMIT 1) AS quiz
 FROM published_lesson l JOIN course c ON c.id=l.course_id
 """;
    private static final String TASKS =
            """
 SELECT e.id,e.lesson_id,e.title,e.difficulty,e.statement_md,e.starter_code,e.max_score,r.source_code,
 (SELECT jsonb_agg(jsonb_build_object('stdin',t.stdin,'expectedOutput',t.expected_output,
 'visible',t.is_public,'weight',t.weight) ORDER BY t.position) FROM test_case t WHERE t.exercise_id=e.id) AS tests
 FROM exercise e LEFT JOIN exercise_reference_solution r ON r.exercise_id=e.id
 WHERE e.language='python' AND e.grading_type='OUTPUT_MATCH' AND (r.language IS NULL OR r.language='python')
 """;

    private List<Lesson> pages(List<Long> ids) {
        if (ids.isEmpty()) return List.of();
        return jdbc.sql(PAGES + " WHERE l.id IN (:ids) ORDER BY l.course_slug,l.position")
                .param("ids", ids)
                .query(
                        (r, i) ->
                                new Lesson(
                                        r.getLong("id"),
                                        new Page(
                                                new Course(
                                                        r.getString("course_slug"),
                                                        r.getString("course_title"),
                                                        r.getString("summary"),
                                                        r.getString("study_level")),
                                                r.getString("slug"),
                                                r.getString("title"),
                                                r.getInt("position"),
                                                r.getString("body_markdown"),
                                                r.getString("quiz") == null
                                                        ? List.of()
                                                        : List.of(
                                                                JSON.readValue(
                                                                        r.getString("quiz"),
                                                                        QuizBank.Question[]
                                                                                .class)))))
                .list();
    }

    private List<Task> tasks(List<Long> ids) {
        if (ids.isEmpty()) return List.of();
        return jdbc.sql(TASKS + " AND e.id IN (:ids) ORDER BY e.id")
                .param("ids", ids)
                .query(
                        (r, i) ->
                                new Task(
                                        r.getLong("id"),
                                        r.getLong("lesson_id"),
                                        new Exercise(
                                                r.getString("title"),
                                                r.getString("difficulty"),
                                                r.getString("statement_md"),
                                                r.getString("starter_code"),
                                                r.getInt("max_score"),
                                                r.getString("source_code"),
                                                r.getString("tests") == null
                                                        ? List.of()
                                                        : List.of(
                                                                JSON.readValue(
                                                                        r.getString("tests"),
                                                                        CareerBundle.Example[]
                                                                                .class)))))
                .list();
    }

    CareerBundle exportLive(String slug) {
        var tracks =
                jdbc.sql(
                                """
 SELECT t.slug,v.document FROM career_track t JOIN career_version v ON t.slug=v.slug AND v.revision=t.live
 WHERE NOT t.archived AND (:slug='' OR t.slug=:slug) ORDER BY t.slug LIMIT 31
 """)
                        .param("slug", slug)
                        .query(
                                (r, i) ->
                                        new Track(
                                                r.getString("slug"),
                                                JSON.readValue(
                                                        r.getString("document"),
                                                        CareerDocument.class)))
                        .list();
        if (tracks.isEmpty()) throw CareerEditor.missing();
        var refs = CareerBundle.references(tracks);
        CareerBundle.require(tracks.size() <= 30 && refs.tasks().size() <= 250);
        var labs = tasks(List.copyOf(refs.tasks()));
        labs.forEach(t -> refs.lessons().add(t.lessonId()));
        CareerBundle.require(refs.lessons().size() <= 500);
        return new CareerBundle(1, tracks, pages(List.copyOf(refs.lessons())), labs);
    }

    boolean exists(String slug) {
        return jdbc.sql("SELECT EXISTS(SELECT FROM course WHERE slug=?)")
                .param(slug)
                .query(Boolean.class)
                .single();
    }

    Long matching(Page page) {
        var ids =
                jdbc.sql("SELECT id FROM published_lesson WHERE course_slug=? AND slug=?")
                        .params(page.course().slug(), page.slug())
                        .query(Long.class)
                        .list();
        var found = pages(ids);
        return found.size() == 1 && found.getFirst().page().equals(page)
                ? found.getFirst().id()
                : null;
    }

    Long matching(long lesson, Exercise exercise) {
        var ids =
                jdbc.sql("SELECT id FROM exercise WHERE lesson_id=? AND title=? LIMIT 2")
                        .params(lesson, exercise.title())
                        .query(Long.class)
                        .list();
        if (ids.size() != 1) return null;
        var found = tasks(ids);
        return found.size() == 1 && found.getFirst().exercise().equals(exercise)
                ? ids.getFirst()
                : null;
    }

    private long addCourse(Course c) {
        return jdbc.sql(
                        "INSERT INTO course(slug,title,summary,study_level,published_at) VALUES (?,?,?,?,now()) RETURNING id")
                .params(c.slug(), c.title(), c.summary(), c.studyLevel())
                .query(Long.class)
                .single();
    }

    void insertNew(CareerBundle pack, Map<Long, Long> lessons, Map<Long, Long> tasks) {
        var courses = new java.util.HashMap<Course, Long>();
        for (var l : pack.lessons()) {
            if (lessons.containsKey(l.id())) continue;
            var p = l.page();
            long course = courses.computeIfAbsent(p.course(), this::addCourse);
            long id =
                    jdbc.sql(
                                    "INSERT INTO lesson(course_id,slug,title,position,body_markdown,published_at) VALUES (?,?,?,?,?,now()) RETURNING id")
                            .params(course, p.slug(), p.title(), p.position(), p.body())
                            .query(Long.class)
                            .single();
            if (!p.quiz().isEmpty()) bank.publish(id, p.quiz());
            lessons.put(l.id(), id);
        }
        for (var t : pack.tasks()) {
            if (tasks.containsKey(t.id())) continue;
            tasks.put(t.id(), insertTask(lessons.get(t.lessonId()), t.exercise()));
        }
    }

    private long insertTask(long owner, Exercise e) {
        long id =
                jdbc.sql(
                                """
 INSERT INTO exercise(lesson_id,title,language,difficulty,statement_md,starter_code,grading_type,max_score)
 VALUES (?,?,'python',?,?,?,'OUTPUT_MATCH',?) RETURNING id
 """)
                        .params(
                                owner,
                                e.title(),
                                e.difficulty(),
                                e.statement(),
                                e.starter(),
                                e.maxScore())
                        .query(Long.class)
                        .single();

        if (e.solution() != null)
            jdbc.sql(
                            "INSERT INTO exercise_reference_solution(exercise_id,language,source_code) VALUES (?,'python',?)")
                    .params(id, e.solution())
                    .update();
        int position = 0;
        for (var c : e.tests())
            jdbc.sql(
                            "INSERT INTO test_case(exercise_id,position,stdin,expected_output,is_public,weight) VALUES (?,?,?,?,?,?)")
                    .params(id, ++position, c.stdin(), c.expectedOutput(), c.visible(), c.weight())
                    .update();
        return id;
    }
}
