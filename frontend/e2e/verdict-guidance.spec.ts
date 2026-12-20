import { expect, test } from "@playwright/test";
import { pilotLesson, registerLearner } from "./helpers";

test("wrong answer shows guidance and links to the first failed public test", async ({
  page,
}) => {
  await registerLearner(page, true);
  await page.goto(pilotLesson);
  await page.getByRole("link", { name: /Qua ngưỡng điểm/ }).click();
  await page
    .locator(".cm-content[contenteditable=true]")
    .fill('print("fixture-wrong")');
  await page.getByRole("button", { name: /^Nộp bài/ }).click();

  const region = page
    .getByRole("tabpanel", { name: "Kết quả" })
    .getByRole("region", { name: "Kết quả chấm" });
  await expect(region.getByText("Chuyện gì đã xảy ra?")).toBeVisible({
    timeout: 30_000,
  });
  await expect(region.getByText("Nên thử", { exact: true })).toBeVisible();

  await region.getByRole("link", { name: "Test 1" }).click();
  const firstTest = region.locator("#test-result-1");
  await expect(firstTest).toHaveAttribute("open", "");
  await expect(
    firstTest.getByText("Kết quả in ra khác kết quả mong đợi."),
  ).toBeVisible();

  const hiddenTest = region.locator("#test-result-3");
  await expect(hiddenTest).not.toContainText("INCORRECT");
  await expect(hiddenTest).not.toContainText("10");
});

test("hidden test failure shows edge-case guidance without leaking hidden data", async ({
  page,
}) => {
  await registerLearner(page, true);
  await page.goto(pilotLesson);
  await page.getByRole("link", { name: /Qua ngưỡng điểm/ }).click();
  await page
    .locator(".cm-content[contenteditable=true]")
    .fill('print("fixture-wrong")');
  const exerciseId = Number(new URL(page.url()).pathname.split("/").at(-1));

  await page.route(/\/api\/v1\/submissions\/\d+$/, async (route) => {
    const submissionId = Number(
      new URL(route.request().url()).pathname.split("/").at(-1),
    );
    await route.fulfill({
      json: {
        submission_id: submissionId,
        exercise_id: exerciseId,
        status: "DONE",
        verdict: "WRONG_ANSWER",
        score: 67,
        max_score: 100,
        created_at: new Date().toISOString(),
        tests: [
          {
            position: 1,
            public: true,
            passed: true,
            verdict: "ACCEPTED",
            stdin: "5",
            expected_output: "PASS",
            actual_output: "PASS",
          },
          {
            position: 2,
            public: true,
            passed: true,
            verdict: "ACCEPTED",
            stdin: "4",
            expected_output: "RETRY",
            actual_output: "RETRY",
          },
          {
            position: 3,
            public: false,
            passed: false,
            verdict: "WRONG_ANSWER",
            stdin: "HIDDEN_STDIN_99999",
            expected_output: "HIDDEN_EXPECTED_88888",
            actual_output: "HIDDEN_ACTUAL_77777",
          },
        ],
      },
    });
  });

  await page.getByRole("button", { name: /^Nộp bài/ }).click();
  const region = page
    .getByRole("tabpanel", { name: "Kết quả" })
    .getByRole("region", { name: "Kết quả chấm" });
  await expect(region.getByText(/Lỗi xảy ra ở một test ẩn\./)).toBeVisible();
  await expect(region).not.toContainText("HIDDEN_STDIN_99999");
  await expect(region).not.toContainText("HIDDEN_EXPECTED_88888");
  await expect(region).not.toContainText("HIDDEN_ACTUAL_77777");
});
