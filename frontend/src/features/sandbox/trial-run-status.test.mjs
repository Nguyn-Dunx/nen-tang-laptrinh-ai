import assert from "node:assert/strict";
import { test } from "node:test";
import { isTrialRunPending, trialRunSummary } from "./trial-run-status.ts";

test("trial run summary counts passed cases against the available examples", () => {
  assert.equal(
    trialRunSummary([{ passed: true }, { passed: false }], 2),
    "Đạt 1/2 ví dụ",
  );
});

test("trial run status is pending only while queued or running", () => {
  assert.equal(isTrialRunPending("QUEUED"), true);
  assert.equal(isTrialRunPending("RUNNING"), true);
  assert.equal(isTrialRunPending("DONE"), false);
  assert.equal(isTrialRunPending("FAILED"), false);
});
