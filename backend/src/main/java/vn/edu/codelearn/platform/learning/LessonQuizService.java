package vn.edu.codelearn.platform.learning;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.util.ArrayList;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.codelearn.platform.common.ApiException;
import vn.edu.codelearn.platform.identity.CurrentUser;

@Service
class LessonQuizService {
    record Attempt(
            @Positive long quizId,
            @NotNull @Size(min = 1, max = 10) List<@NotNull Integer> answers) {}

    record Prompt(String prompt, List<String> choices) {}

    record Feedback(int selectedIndex, int correctIndex, String explanation) {}

    record Result(int correctCount, int bestCount, int attempts, List<Feedback> feedback) {}

    record View(Long quizId, List<Prompt> questions, Result result) {}

    private final CurrentUser current;
    private final LessonQuizRepository quizzes;

    LessonQuizService(CurrentUser current, LessonQuizRepository quizzes) {
        this.current = current;
        this.quizzes = quizzes;
    }

    @Transactional(readOnly = true)
    View read(String course, String lesson) {
        return view(quizzes.load(course, lesson, current.id(), false));
    }

    @Transactional
    View submit(String course, String lesson, Attempt input) {
        long user = current.id();
        var quiz = quizzes.load(course, lesson, user, true);
        if (quiz.id() == null || quiz.id() != input.quizId())
            throw new ApiException(HttpStatus.CONFLICT, "QUIZ_VERSION_CONFLICT");
        var answers = input.answers();
        if (answers.size() != quiz.questions().size()) throw invalid();
        int count = 0;
        for (int i = 0; i < answers.size(); i++) {
            var question = quiz.questions().get(i);
            int selected = answers.get(i);
            if (selected < 0 || selected >= question.choices().size()) throw invalid();
            if (selected == question.correctIndex()) count++;
        }
        var result = quizzes.record(user, input.quizId(), answers, count);
        return view(new LessonQuizRepository.Quiz(quiz.id(), quiz.questions(), result));
    }

    private static View view(LessonQuizRepository.Quiz quiz) {
        var prompts =
                quiz.questions().stream().map(q -> new Prompt(q.prompt(), q.choices())).toList();
        var score = quiz.score();
        if (score == null) return new View(quiz.id(), prompts, null);
        var feedback = new ArrayList<Feedback>();
        for (int i = 0; i < prompts.size(); i++) {
            var q = quiz.questions().get(i);
            feedback.add(new Feedback(score.answers().get(i), q.correctIndex(), q.explanation()));
        }
        return new View(
                quiz.id(),
                prompts,
                new Result(score.correct(), score.best(), score.attempts(), feedback));
    }

    private static ApiException invalid() {
        return new ApiException(HttpStatus.BAD_REQUEST, "QUIZ_INVALID_ANSWERS");
    }
}
