import type { TrialRunTestResult } from "@/lib/api/types";

export function isTrialRunPending(status?: string) {
  return status === "QUEUED" || status === "RUNNING";
}

export function trialRunSummary(
  tests: TrialRunTestResult[],
  testCount: number,
) {
  const passed = tests.filter((test) => test.passed).length;
  return `Đạt ${passed}/${testCount} ví dụ`;
}
