import { expect, test } from "@playwright/test";
import { pilotLesson, registerLearner } from "./helpers";

test("learner can retry a graded exercise from the dashboard and clear it on success", async ({
  page,
}) => {
  await registerLearner(page, true);
  await page.goto("/dashboard");
  const review = page.getByRole("region", { name: "Bài cần ôn" });
  await expect(
    review.getByRole("link", { name: "Chọn bài tập" }),
  ).toHaveAttribute("href", "/practice");
  await page.goto(pilotLesson);
  await page.getByRole("link", { name: /Qua ngưỡng điểm/ }).click();
  await expect(page).toHaveURL(
    /\/exercises\/\d+\?course=python-co-ban&lesson=dieu-kien$/,
  );
  const exercise = page.url();
  const editor = page.locator(".cm-content[contenteditable=true]");
  const submit = page.getByRole("button", { name: /^Nộp bài/ });
  const result = page.getByRole("tabpanel", { name: "Kết quả" });
  await editor.fill('print("fixture-wrong")');
  await submit.click();
  await expect(result).toContainText("Sai kết quả");

  await page.goto("/practice");
  await page.getByLabel("Trạng thái", { exact: true }).selectOption("Đã thử");
  await expect(page.locator(".practice-row")).toHaveCount(1);
  await expect(page.locator(".practice-row")).toContainText("Qua ngưỡng điểm");
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/dashboard");
  await expect(review).toContainText("Đã đạt 0/1");
  await expect(review).toContainText("Sai kết quả");
  await expect(
    review.getByRole("link", { name: /Ôn lại bài học/ }),
  ).toHaveAttribute("href", pilotLesson);
  expect(await review.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
  const retry = review.getByRole("link", { name: /Làm lại Qua ngưỡng điểm/ });
  await retry.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(exercise);
  await page.setViewportSize({ width: 1280, height: 850 });
  await editor.fill('print("PASS" if int(input()) >= 5 else "RETRY")');
  await submit.click();
  await expect(result).toContainText("Bài làm chính xác");
  await page.goto("/dashboard");
  await expect(review).toContainText("Đã đạt 1/1");
  await expect(review).toContainText("Bạn đã đạt tất cả");
  await expect(retry).toHaveCount(0);
  await page.goto("/practice");
  await page.getByLabel("Trạng thái", { exact: true }).selectOption("Đã giải");
  await expect(page.locator(".practice-row")).toHaveCount(1);
  await expect(page.locator(".practice-row")).toContainText("Qua ngưỡng điểm");
});

test("practice review can retry a failed request and page independently of course progress", async ({
  page,
}) => {
  await registerLearner(page);
  let offline = true;
  await page.route("**/api/v1/me/learning/practice-review?*", async (route) => {
    if (offline) {
      return route.fulfill({
        status: 503,
        json: { code: "SERVICE_UNAVAILABLE" },
      });
    }
    const current = Number(
      new URL(route.request().url()).searchParams.get("page"),
    );
    await route.fulfill({
      json: {
        page: current,
        size: 1,
        solved: 2,
        needsReview: 2,
        items: [
          {
            exerciseId: current + 1,
            courseSlug: "python-co-ban",
            lessonSlug: "dieu-kien",
            lessonTitle: "Điều kiện",
            title: `Đề số ${current + 1}`,
            attempts: 2,
            lastVerdict: "TIME_LIMIT",
          },
        ],
      },
    });
  });
  await page.goto("/dashboard");
  const review = page.getByRole("region", { name: "Bài cần ôn" });
  await expect(review.getByRole("alert")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Tiến độ theo khóa học" }),
  ).toBeVisible();
  offline = false;
  await review.getByRole("button", { name: "Thử lại" }).click();
  await expect(review).toContainText("Đề số 1");
  const next = review.getByRole("button", { name: "Trang bài cần ôn sau" });
  await next.click();
  await expect(review).toContainText("Đề số 2");
  await expect(next).toBeDisabled();
  await review.getByRole("button", { name: "Trang bài cần ôn trước" }).click();
  await expect(review).toContainText("Đề số 1");
});
