import assert from "node:assert/strict";
import { test } from "node:test";
import { firstFailedTest, verdictGuidance } from "./submission-status.ts";

const failureVerdicts = [
  "WRONG_ANSWER",
  "TIME_LIMIT",
  "MEMORY_LIMIT",
  "RUNTIME_ERROR",
  "COMPILE_ERROR",
];

test("returns null while submission is still pending", () => {
  assert.equal(verdictGuidance("QUEUED", null), null);
  assert.equal(verdictGuidance("RUNNING", null), null);
  assert.equal(verdictGuidance("QUEUED", "WRONG_ANSWER"), null);
});

test("returns guidance with oneLine and at least two tips for every failure verdict", () => {
  for (const verdict of failureVerdicts) {
    const guidance = verdictGuidance("DONE", verdict);
    assert.ok(guidance, `expected guidance for ${verdict}`);
    assert.ok(guidance.explanation.length > 0);
    assert.ok(guidance.oneLine && guidance.oneLine.length > 0);
    assert.ok(guidance.tips.length >= 2, `expected >= 2 tips for ${verdict}`);
    for (const tip of guidance.tips) {
      assert.ok(tip.length <= 120, `tip too long for ${verdict}: ${tip}`);
    }
  }
});

test("returns congratulatory guidance for ACCEPTED and system guidance for FAILED", () => {
  const accepted = verdictGuidance("DONE", "ACCEPTED");
  assert.ok(accepted);
  assert.ok(accepted.explanation.length > 0);
  assert.equal(accepted.oneLine, undefined);
  assert.ok(accepted.tips.length >= 1);
  for (const tip of accepted.tips) {
    assert.ok(tip.length <= 120);
  }

  const failed = verdictGuidance("FAILED", null);
  assert.ok(failed);
  assert.ok(failed.explanation.length > 0);
  assert.ok(failed.tips.length >= 2);
  for (const tip of failed.tips) {
    assert.ok(tip.length <= 120);
  }
});

test("falls back to generic guidance for unknown or missing verdicts", () => {
  for (const verdict of ["UNKNOWN_VERDICT", null, undefined]) {
    const guidance = verdictGuidance("DONE", verdict);
    assert.ok(guidance);
    assert.equal(guidance.explanation, "Bài làm chưa đạt.");
    assert.deepEqual(guidance.tips, [
      "Đối chiếu với đề bài và ví dụ công khai.",
    ]);
  }
});

test("firstFailedTest picks the lowest position regardless of array order", () => {
  const tests = [
    { position: 4, passed: false },
    { position: 1, passed: true },
    { position: 2, passed: false },
    { position: 3, passed: false },
  ];
  const snapshot = tests.map((item) => ({ ...item }));
  assert.equal(firstFailedTest(tests)?.position, 2);
  assert.deepEqual(tests, snapshot);
});

test("firstFailedTest returns undefined when all tests pass or list is empty", () => {
  assert.equal(firstFailedTest([]), undefined);
  assert.equal(
    firstFailedTest([
      { position: 1, passed: true },
      { position: 2, passed: true },
    ]),
    undefined,
  );
});
