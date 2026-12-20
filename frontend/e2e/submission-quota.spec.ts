import { expect, test } from "@playwright/test";
import { pilotLesson, registerLearner } from "./helpers";

test("submission quota disables at the limit and refreshes after reset", async ({
  page,
}) => {
  await registerLearner(page, true);
  const now = Date.parse("2026-12-20T10:00:00.000Z");
  const resetAt = now + 60_000;
  let submissions = 0;
  let quotaReset = false;
  await page.clock.install({ time: new Date(now) });
  await page.route("**/api/v1/submissions/quota", async (route) => {
    const reset = quotaReset ? resetAt + 60_000 : resetAt;
    await route.fulfill({
      headers: { "Cache-Control": "no-store" },
      json: {
        rate: {
          limit: 1,
          remaining: submissions > 0 && !quotaReset ? 0 : 1,
          windowSeconds: 60,
          resetAt: new Date(reset).toISOString(),
        },
        pending: { limit: 3, current: 0 },
      },
    });
  });
  await page.route("**/api/v1/exercises/*/submissions", async (route) => {
    submissions += 1;
    await route.fulfill({
      status: 202,
      headers: { Location: "/api/v1/submissions/9001" },
      json: {
        submission_id: 9001,
        status: "QUEUED",
        verdict: null,
        created_at: new Date().toISOString(),
      },
    });
  });
  await page.route("**/api/v1/submissions/9001", async (route) => {
    await route.fulfill({
      json: {
        submission_id: 9001,
        exercise_id: 1,
        status: "DONE",
        verdict: "ACCEPTED",
        score: 100,
        max_score: 100,
        created_at: new Date().toISOString(),
        tests: [],
      },
    });
  });

  await page.goto(pilotLesson);
  await page.getByRole("link", { name: /Qua ngưỡng điểm/ }).click();
  const submit = page.getByRole("button", { name: /^Nộp bài/ });
  await expect(page.getByText("Còn 1/1 lượt nộp trong phút này.")).toBeVisible();
  await page.locator(".cm-content[contenteditable=true]").fill('print("PASS")');
  await submit.click();

  await expect(
    page.getByText("Còn 0/1 lượt nộp trong phút này."),
  ).toBeVisible();
  await expect(page.getByText("Bài làm chính xác", { exact: true })).toBeVisible();
  await expect(submit).toBeDisabled();

  quotaReset = true;
  await page.clock.fastForward(60_000);
  await expect(page.getByText("Còn 1/1 lượt nộp trong phút này.")).toBeVisible();
  await expect(submit).toBeEnabled();
});

test("guests do not request or see submission quotas", async ({ page }) => {
  let quotaRequests = 0;
  await page.route("**/api/v1/submissions/quota", async (route) => {
    quotaRequests += 1;
    await route.continue();
  });
  await page.goto(pilotLesson);
  await page.getByRole("link", { name: /Qua ngưỡng điểm/ }).click();
  await expect(
    page.locator(".cm-content[contenteditable=true]"),
  ).toBeVisible();
  await page.waitForLoadState("networkidle");
  expect(quotaRequests).toBe(0);
  await expect(page.getByLabel("Hạn mức nộp bài")).toHaveCount(0);
});
