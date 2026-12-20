import assert from "node:assert/strict";
import { test } from "node:test";
import {
  pendingSubmissionLabel,
  secondsUntilQuotaReset,
  submissionRateLabel,
} from "./submission-quota.ts";

test("quota countdown rounds up and never goes below zero", () => {
  assert.equal(
    secondsUntilQuotaReset("2026-12-20T10:00:01.001Z", Date.parse("2026-12-20T10:00:00Z")),
    2,
  );
  assert.equal(
    secondsUntilQuotaReset("2026-12-20T09:59:59Z", Date.parse("2026-12-20T10:00:00Z")),
    0,
  );
});

test("quota labels reflect the configured window and pending count", () => {
  assert.equal(submissionRateLabel(3, 5, 60), "Còn 3/5 lượt nộp trong phút này.");
  assert.equal(submissionRateLabel(2, 4, 30), "Còn 2/4 lượt nộp trong 30 giây này.");
  assert.equal(pendingSubmissionLabel(2, 3), "2/3 bài đang chờ chấm.");
});
