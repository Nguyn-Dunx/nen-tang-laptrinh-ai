package vn.edu.codelearn.platform.analytics;

import java.time.Instant;
import java.util.List;
import vn.edu.codelearn.platform.identity.IdentityAnalyticsReader;
import vn.edu.codelearn.platform.submission.SubmissionAnalyticsReader;
import vn.edu.codelearn.platform.tutor.TutorAnalyticsReader;

final class AnalyticsViews {

    private AnalyticsViews() {}

    record Overview(
            int windowDays,
            Instant generatedAt,
            IdentityAnalyticsReader.Summary users,
            ContentOverview content,
            LearningOverview learning,
            SubmissionOverview submissions,
            TutorOverview tutor) {}

    record ContentOverview(
            long publishedCourses,
            long draftCourses,
            long publishedLessons,
            long pendingReviews,
            long publishedPaths) {}

    record LearningOverview(
            long totalLessonViews,
            long completedLessons,
            long completionsInWindow,
            long activeLearnersInWindow) {}

    record SubmissionOverview(
            long total,
            long inWindow,
            long acceptedTotal,
            long doneTotal,
            Double acceptanceRatePercent,
            long pendingOrRunning,
            long failedTotal,
            List<SubmissionAnalyticsReader.VerdictCount> verdictBreakdown,
            List<SubmissionAnalyticsReader.DailyPoint> dailyTrend) {}

    record TutorOverview(
            long totalQuestions,
            long questionsInWindow,
            long providerErrors,
            long totalInputTokens,
            long totalOutputTokens,
            long avgLatencyMs,
            long helpfulCount,
            long notHelpfulCount,
            long ratedCount,
            Double helpfulRatePercent,
            List<TutorAnalyticsReader.HintTierCount> hintLevelBreakdown,
            List<TutorAnalyticsReader.DailyPoint> dailyTrend) {}
}
