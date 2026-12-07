import { expect, test } from "@playwright/test";
import { pilotLesson, registerLearner } from "./helpers";

test("a slow grading response can be resumed after the 90-second polling window", async ({
  page,
}) => {
  await registerLearner(page, true);
  await page.goto(pilotLesson);
  await page.getByRole("link", { name: /Qua ngưỡng điểm/ }).click();
  await page
    .locator(".cm-content[contenteditable=true]")
    .fill('print("PASS" if int(input()) >= 5 else "RETRY")');
  await page.clock.install();
  const exerciseId = Number(new URL(page.url()).pathname.split("/").at(-1));
  let holdStatus = true;
  // Keep the existing handler active while switching from a queued fixture to the real result.
  await page.route(/\/api\/v1\/submissions\/\d+$/, async (route) => {
    if (!holdStatus) {
      await route.continue();
      return;
    }
    const submissionId = Number(
      new URL(route.request().url()).pathname.split("/").at(-1),
    );
    await route.fulfill({
      json: {
        submission_id: submissionId,
        exercise_id: exerciseId,
        status: "QUEUED",
        score: null,
        verdict: null,
        max_score: 100,
        created_at: new Date().toISOString(),
        tests: [],
      },
    });
  });
  await page.getByRole("button", { name: /^Nộp bài/ }).click();
  const result = page.getByRole("tabpanel", { name: "Kết quả" });
  await expect(
    result.getByText("Đang chờ chấm", { exact: true }),
  ).toBeVisible();
  await page.clock.fastForward(91_000);
  const resume = result.getByRole("button", { name: "Tiếp tục theo dõi" });
  await expect(resume).toBeVisible();
  holdStatus = false;
  await resume.click();
  await expect(
    result
      .getByRole("region", { name: "Kết quả chấm" })
      .getByRole("status")
      .getByText("Bài làm chính xác", { exact: true }),
  ).toBeVisible();
});
