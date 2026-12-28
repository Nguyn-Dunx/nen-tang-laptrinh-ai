package vn.edu.codelearn.platform.learning;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import vn.edu.codelearn.platform.learning.QuizBank.Question;

record CareerBundle(
        int version,
        @NotNull @Size(min = 1, max = 30) List<@Valid @NotNull Track> tracks,
        @NotNull @Size(min = 1, max = 500) List<@Valid @NotNull Lesson> lessons,
        @NotNull @Size(max = 250) List<@Valid @NotNull Task> tasks) {
    static final String SLUG = "[a-z0-9]+(-[a-z0-9]+)*";

    record Track(
            @NotNull @Size(max = 40) @Pattern(regexp = "[a-z]+(-[a-z]+)*") String slug,
            @NotNull @Valid CareerDocument document) {}

    record Course(
            @NotNull @Size(max = 100) @Pattern(regexp = SLUG) String slug,
            @NotBlank @Size(max = 200) String title,
            @NotNull @Size(max = 500) String summary,
            @Pattern(regexp = "BEGINNER|INTERMEDIATE|ADVANCED") String studyLevel) {}

    record Page(
            @NotNull @Valid Course course,
            @NotNull @Size(max = 100) @Pattern(regexp = SLUG) String slug,
            @NotBlank @Size(max = 200) String title,
            @Positive int position,
            @NotBlank @Size(max = 150000) String body,
            @NotNull @Size(max = 10) List<@Valid @NotNull Question> quiz) {
        String path() {
            return course.slug() + "/" + slug;
        }
    }

    record Lesson(@Positive long id, @NotNull @Valid Page page) {}

    record Example(
            @NotNull @Size(max = 4096) String stdin,
            @NotNull @Size(max = 4096) String expectedOutput,
            @NotNull Boolean visible,
            @Positive @Max(100) int weight) {}

    record Exercise(
            @NotBlank @Size(max = 200) String title,
            @NotNull @Pattern(regexp = "(?i)easy|medium|hard|beginner|intermediate|advanced")
                    String difficulty,
            @NotBlank @Size(max = 10000) String statement,
            @NotNull @Size(max = 16000) String starter,
            @Positive @Max(1000) int maxScore,
            @Size(max = 16000) String solution,
            @NotNull @Size(min = 1, max = 20) List<@Valid @NotNull Example> tests) {}

    record Task(@Positive long id, @Positive long lessonId, @NotNull @Valid Exercise exercise) {}

    // All source IDs are references within this file only.
    static CareerDocument map(CareerDocument doc, Map<Long, Long> lessons, Map<Long, Long> tasks) {
        var stages = new java.util.ArrayList<CareerDocument.Stage>();
        for (var s : doc.stages()) {
            var skills = new java.util.ArrayList<CareerDocument.Skill>();
            for (var k : s.skills())
                skills.add(
                        new CareerDocument.Skill(
                                k.title(),
                                k.description(),
                                lessons.get(k.lessonId()),
                                k.mandatory(),
                                k.needsQuiz(),
                                link(k.exerciseId(), tasks)));
            stages.add(
                    new CareerDocument.Stage(
                            s.level(),
                            s.label(),
                            s.experience(),
                            s.title(),
                            s.goal(),
                            s.project(),
                            s.checks(),
                            link(s.labId(), tasks),
                            skills));
        }
        return new CareerDocument(
                doc.name(), doc.summary(), doc.position(), doc.cover(), stages, doc.questions());
    }

    // Negative IDs keep pending inserts distinct from absent optional resources during preview.
    private static Long link(Long id, Map<Long, Long> tasks) {
        return id == null ? null : tasks.getOrDefault(id, -id);
    }

    record References(Set<Long> lessons, Set<Long> tasks, Set<Long> quizzes) {}

    static References references(List<Track> tracks) {
        var refs = new References(new HashSet<>(), new HashSet<>(), new HashSet<>());
        for (var t : tracks) {
            t.document().validatePublication();
            for (var stage : t.document().stages()) {
                if (stage.labId() != null) refs.tasks().add(stage.labId());
                for (var skill : stage.skills()) {
                    refs.lessons().add(skill.lessonId());
                    if (skill.needsQuiz()) refs.quizzes().add(skill.lessonId());
                    if (skill.exerciseId() != null) refs.tasks().add(skill.exerciseId());
                }
            }
        }
        return refs;
    }

    void validateLinks() {
        var refs = references(tracks);
        var paths = new HashSet<String>();
        var positions = new HashSet<String>();
        var courses = new java.util.HashMap<String, Course>();
        var names = new HashSet<String>();
        require(
                version == 1
                        && tracks.stream().map(Track::slug).distinct().count() == tracks.size());
        for (var task : tasks) {
            require(
                    refs.tasks().remove(task.id())
                            && names.add(task.lessonId() + "/" + task.exercise().title()));
            refs.lessons().add(task.lessonId());
        }
        for (var l : lessons) {
            var page = l.page();
            var c = page.course();
            require(
                    refs.lessons().remove(l.id())
                            && paths.add(page.path())
                            && positions.add(c.slug() + "/" + page.position()));
            require(courses.computeIfAbsent(c.slug(), key -> c).equals(c));
            require(!refs.quizzes().contains(l.id()) || !page.quiz().isEmpty());
            page.quiz().forEach(Question::validate);
        }
        require(refs.tasks().isEmpty() && refs.lessons().isEmpty());
    }

    static void require(boolean valid) {
        if (!valid) throw CareerDocument.invalid();
    }
}
