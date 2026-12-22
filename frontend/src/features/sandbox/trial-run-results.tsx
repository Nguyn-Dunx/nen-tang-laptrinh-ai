"use client";

import {
  CheckCircle2,
  CircleAlert,
  Clock3,
  LoaderCircle,
  XCircle,
} from "lucide-react";
import type { TrialRunTestResult, TrialRunView } from "@/lib/api/types";
import { submissionLabel } from "./submission-status";
import { isTrialRunPending, trialRunSummary } from "./trial-run-status";

function TestResult({ test }: { test: TrialRunTestResult }) {
  return (
    <details
      className={`test-result ${test.passed ? "test-result-success" : "test-result-danger"}`}
    >
      <summary>
        {test.passed ? <CheckCircle2 size={17} /> : <XCircle size={17} />}
        <span>
          Test {test.position} · {test.passed ? "Đạt" : "Chưa đạt"}
        </span>
        <span className="test-result-verdict">
          {submissionLabel("DONE", test.verdict)}
        </span>
      </summary>
      <div className="test-io">
        <div>
          <span>Đầu vào</span>
          <pre>{test.stdin || "(trống)"}</pre>
        </div>
        <div>
          <span>Kết quả mong đợi</span>
          <pre>{test.expected_output || "(trống)"}</pre>
        </div>
        <div>
          <span>Kết quả thực tế</span>
          <pre>{test.actual_output || "(trống)"}</pre>
        </div>
      </div>
      {test.time_ms != null && (
        <p className="submission-metrics">
          <Clock3 size={15} />
          <span>{test.time_ms} ms</span>
        </p>
      )}
    </details>
  );
}

export function TrialRunResults({
  trialRun,
  sourceChanged,
}: {
  trialRun: TrialRunView;
  sourceChanged: boolean;
}) {
  const pending = isTrialRunPending(trialRun.status);
  const Icon = pending
    ? LoaderCircle
    : trialRun.status === "FAILED"
      ? CircleAlert
      : trialRun.tests.some((test) => test.passed)
        ? CheckCircle2
        : XCircle;

  return (
    <section
      className="trial-run-results"
      aria-labelledby="trial-run-results-title"
    >
      <div className="section-heading compact">
        <h2 id="trial-run-results-title">Kết quả chạy thử · không tính điểm</h2>
      </div>
      <div
        className={`submission-summary submission-summary-${pending ? "pending" : trialRun.status === "FAILED" ? "warning" : trialRun.tests.some((test) => test.passed) ? "success" : "danger"}`}
        role="status"
        aria-live="polite"
      >
        <Icon size={21} className={pending ? "spin" : undefined} />
        <div>
          <strong>
            {pending
              ? submissionLabel(trialRun.status)
              : trialRun.status === "FAILED"
                ? submissionLabel(trialRun.status)
                : trialRunSummary(trialRun.tests, trialRun.test_count)}
          </strong>
          {pending && (
            <p>
              Hệ thống đang chạy các ví dụ công khai. Kết quả sẽ được cập nhật
              tại đây.
            </p>
          )}
          {trialRun.status === "FAILED" && trialRun.error_message && (
            <p>{trialRun.error_message}</p>
          )}
        </div>
      </div>
      {sourceChanged && (
        <p className="sandbox-notice">
          <CircleAlert size={16} />
          Kết quả này thuộc phiên bản mã đã chạy thử.
        </p>
      )}
      {trialRun.tests.length > 0 && (
        <div className="test-results-list">
          {trialRun.tests.map((test) => (
            <TestResult key={test.position} test={test} />
          ))}
        </div>
      )}
    </section>
  );
}
