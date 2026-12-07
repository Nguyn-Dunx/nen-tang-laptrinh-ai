package vn.edu.codelearn.platform.submission;

public interface GradingHistory {

    Outcome summarize(long userId, long exerciseId);

    record Outcome(long unsuccessfulAttempts, String latestVerdict, boolean accepted) {}
}
