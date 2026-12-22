package vn.edu.codelearn.platform.submission;

interface TrialRunQueue {

    void enqueue(long trialRunId);

    Long dequeue();

    void checkConnection();
}
