package vn.edu.codelearn.platform.analytics;

import java.time.Instant;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.edu.codelearn.platform.content.ContentAnalyticsReader;
import vn.edu.codelearn.platform.identity.IdentityAnalyticsReader;
import vn.edu.codelearn.platform.learning.LearningAnalyticsReader;
import vn.edu.codelearn.platform.submission.SubmissionAnalyticsReader;
import vn.edu.codelearn.platform.tutor.TutorAnalyticsReader;

@Service
class AnalyticsService {

    private final IdentityAnalyticsReader identity;
    private final ContentAnalyticsReader content;
    private final LearningAnalyticsReader learning;
    private final SubmissionAnalyticsReader submissions;
    private final TutorAnalyticsReader tutor;

    AnalyticsService(
            IdentityAnalyticsReader identity,
            ContentAnalyticsReader content,
            LearningAnalyticsReader learning,
            SubmissionAnalyticsReader submissions,
            TutorAnalyticsReader tutor) {
        this.identity = identity;
        this.content = content;
        this.learning = learning;
        this.submissions = submissions;
        this.tutor = tutor;
    }

    @Transactional(readOnly = true)
    AnalyticsViews.Overview overview(int days) {
        int windowDays = normalizeDays(days);
        var contentSummary = content.summarize();
        var learningSummary = learning.summarize(windowDays);
        return new AnalyticsViews.Overview(
                windowDays,
                Instant.now(),
                identity.summarize(windowDays),
                new AnalyticsViews.ContentOverview(
                        contentSummary.publishedCourses(),
                        contentSummary.draftCourses(),
                        contentSummary.publishedLessons(),
                        contentSummary.pendingReviews(),
                        learningSummary.publishedPaths()),
                new AnalyticsViews.LearningOverview(
                        learningSummary.totalLessonViews(),
                        learningSummary.completedLessons(),
                        learningSummary.completionsInWindow(),
                        learningSummary.activeLearnersInWindow()),
                toSubmissionOverview(submissions.summarize(windowDays)),
                toTutorOverview(tutor.summarize(windowDays)));
    }

    private AnalyticsViews.SubmissionOverview toSubmissionOverview(
            SubmissionAnalyticsReader.Summary summary) {
        return new AnalyticsViews.SubmissionOverview(
                summary.total(),
                summary.inWindow(),
                summary.acceptedTotal(),
                summary.doneTotal(),
                summary.acceptanceRatePercent(),
                summary.pendingOrRunning(),
                summary.failedTotal(),
                summary.verdictBreakdown(),
                summary.dailyTrend());
    }

    private AnalyticsViews.TutorOverview toTutorOverview(TutorAnalyticsReader.Summary summary) {
        return new AnalyticsViews.TutorOverview(
                summary.totalQuestions(),
                summary.questionsInWindow(),
                summary.providerErrors(),
                summary.totalInputTokens(),
                summary.totalOutputTokens(),
                summary.avgLatencyMs(),
                summary.helpfulCount(),
                summary.notHelpfulCount(),
                summary.ratedCount(),
                summary.helpfulRatePercent(),
                summary.hintLevelBreakdown(),
                summary.dailyTrend());
    }

    private int normalizeDays(int days) {
        if (days <= 7) {
            return 7;
        }
        return days >= 90 ? 90 : 30;
    }
}
