package vn.edu.codelearn.platform.sandbox;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Objects;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.codelearn.platform.common.ApiException;
import vn.edu.codelearn.platform.identity.CurrentUser;
import vn.edu.codelearn.platform.learning.QuizBank;
import vn.edu.codelearn.platform.sandbox.ProposalViews.Decision;
import vn.edu.codelearn.platform.sandbox.ProposalViews.Detail;
import vn.edu.codelearn.platform.sandbox.ProposalViews.State;
import vn.edu.codelearn.platform.sandbox.ProposalViews.Stored;

@Service
class ProposalService {
    private final CurrentUser current;
    private final ProposalRepository proposals;
    private final ExerciseDraftRepository exercises;
    private final QuizBank quizzes;
    private final SandboxLimitRepository limits;

    ProposalService(
            CurrentUser current,
            ProposalRepository proposals,
            ExerciseDraftRepository exercises,
            QuizBank quizzes,
            SandboxLimitRepository limits) {
        this.current = current;
        this.proposals = proposals;
        this.exercises = exercises;
        this.quizzes = quizzes;
        this.limits = limits;
    }

    List<ProposalViews.Target> targets() {
        return proposals.targets(actor(false));
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    ProposalViews.Page list(boolean admin, int page, int size) {
        if (page < 0 || size < 1 || size > 50)
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR");
        return proposals.list(actor(admin), admin, page, size);
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    Detail get(boolean admin, long id) {
        return detail(actor(admin), admin, id);
    }

    @Transactional
    Detail create(ProposalViews.Create input) {
        long author = actor(false);
        requireAssignment(author, input.lessonId());
        var doc = input.document();
        Long base = doc.kind().equals("QUIZ") ? quizzes.latest(input.lessonId()) : null;
        return detail(author, false, proposals.insert(author, input.lessonId(), doc, base));
    }

    @Transactional
    Detail edit(long id, ProposalViews.Edit input) {
        long author = actor(false);
        var row = lock(author, false, id, input.revision());
        editable(row);
        if (!row.summary().kind().equals(input.document().kind())) throw conflict();
        proposals.save(id, input.document());
        return detail(author, false, id);
    }

    @Transactional
    Detail check(long id, long revision) {
        long author = actor(false);
        var row = lock(author, false, id, revision);
        editable(row);
        var content = row.document().exercise();
        if (content == null) throw conflict();
        if (content.referenceSolution() == null
                || content.referenceSolution().isBlank()
                || content.testCases().stream().noneMatch(ExerciseDraftViews.TestCase::isPublic)
                || content.testCases().stream().allMatch(ExerciseDraftViews.TestCase::isPublic)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "PROPOSAL_TESTS_REQUIRED");
        }
        if (content.referenceSolution().getBytes(StandardCharsets.UTF_8).length
                > limits.get("code_size_max_bytes"))
            throw new ApiException(HttpStatus.PAYLOAD_TOO_LARGE, "SOURCE_CODE_TOO_LARGE");
        if (proposals.recentChecks(author) >= 5)
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "RATE_LIMITED");
        try {
            proposals.transition(id, author, State.CHECKING, "", null, null);
        } catch (DuplicateKeyException ex) {
            throw new ApiException(HttpStatus.CONFLICT, "PROPOSAL_CHECK_BUSY");
        }
        return detail(author, false, id);
    }

    @Transactional
    Detail submit(long id, long revision) {
        long author = actor(false);
        var row = lock(author, false, id, revision);
        if (row.document().exercise() != null) {
            if (row.summary().state() != State.VERIFIED) throw conflict();
        } else {
            editable(row);
            requireLatest(row);
        }
        proposals.transition(id, author, State.IN_REVIEW, "", null, null);
        return detail(author, false, id);
    }

    @Transactional
    Detail decide(long id, ProposalViews.Review input) {
        long reviewer = actor(true);
        var row = lock(reviewer, true, id, input.revision());
        var state = row.summary().state();
        if (row.summary().authorId() == reviewer)
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN");
        String comment = Objects.requireNonNullElse(input.comment(), "").strip();
        if (input.decision() == Decision.REQUEST_CHANGES) {
            if (state != State.IN_REVIEW && state != State.APPROVED) throw conflict();
            if (comment.isBlank())
                throw new ApiException(HttpStatus.BAD_REQUEST, "REVIEW_COMMENT_REQUIRED");
            proposals.transition(id, reviewer, State.CHANGES_REQUESTED, comment, null, null);
        } else if (input.decision() == Decision.APPROVE && state == State.IN_REVIEW) {
            requireAssignment(row.summary().authorId(), row.summary().target().lessonId());
            requireLatest(row);
            proposals.transition(id, reviewer, State.APPROVED, comment, null, null);
        } else if (input.decision() == Decision.PUBLISH && state == State.APPROVED) {
            publish(row, reviewer, comment);
        } else {
            throw conflict();
        }
        return detail(reviewer, true, id);
    }

    private void publish(Stored row, long reviewer, String comment) {
        long lesson = row.summary().target().lessonId();
        requireAssignment(row.summary().authorId(), lesson);
        var doc = row.document();
        Long exercise = null;
        Long quiz = null;
        if (doc.exercise() != null) {
            exercise = exercises.materialize(lesson, doc.exercise());
            exercises.addCases(exercise, doc.exercise());
        } else {
            requireLatest(row);
            quiz = quizzes.publish(lesson, doc.questions());
        }
        proposals.transition(
                row.summary().id(), reviewer, State.PUBLISHED, comment, exercise, quiz);
    }

    private void requireLatest(Stored row) {
        if (row.document().questions() != null
                && !Objects.equals(
                        row.baseQuizId(), quizzes.latest(row.summary().target().lessonId()))) {
            throw new ApiException(HttpStatus.CONFLICT, "QUIZ_VERSION_CONFLICT");
        }
    }

    private long actor(boolean admin) {
        var actor = current.actor();
        if (actor.admin() != admin) throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN");
        return actor.id();
    }

    private Detail detail(long actor, boolean admin, long id) {
        var r = proposals.find(actor, admin, id, false).orElseThrow(ProposalService::missing);
        return new Detail(
                r.summary(),
                r.document(),
                r.checked(),
                r.checkError(),
                r.exerciseId(),
                r.quizId(),
                proposals.events(id));
    }

    private Stored lock(long actor, boolean admin, long id, long revision) {
        var r = proposals.find(actor, admin, id, true).orElseThrow(ProposalService::missing);
        if (r.summary().revision() != revision)
            throw new ApiException(HttpStatus.CONFLICT, "DRAFT_REVISION_CONFLICT");
        if (!admin) requireAssignment(actor, r.summary().target().lessonId());
        return r;
    }

    private void requireAssignment(long author, long lesson) {
        if (!proposals.lockAssigned(author, lesson)) throw missing();
    }

    private static void editable(Stored r) {
        switch (r.summary().state()) {
            case DRAFT, CHECK_FAILED, VERIFIED, CHANGES_REQUESTED -> {}
            default -> throw conflict();
        }
    }

    private static ApiException conflict() {
        return new ApiException(HttpStatus.CONFLICT, "REVIEW_STATE_CONFLICT");
    }

    private static ApiException missing() {
        return new ApiException(HttpStatus.NOT_FOUND, "PROPOSAL_NOT_FOUND");
    }
}
