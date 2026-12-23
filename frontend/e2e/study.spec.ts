import { expect, test } from "@playwright/test";
import { pilotLesson, registerLearner } from "./helpers";

test("a learner plans the week, studies in focus mode and revisits an imperfect quiz", async ({
  page,
}) => {
  await registerLearner(page);
  await page.goto("/dashboard");
  const week = page.getByRole("region", { name: "Mục tiêu tuần" });
  await week.getByRole("button", { name: "Đổi mục tiêu tuần" }).click();
  await week.getByLabel("Số bài mỗi tuần").fill("4");
  await week.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(week).toContainText("0/4");
  await page.goto(pilotLesson);
  await page.getByRole("button", { name: "Tập trung", exact: true }).click();
  await expect(page.locator("#course-outline")).toBeHidden();
  await page.getByRole("button", { name: "Tăng cỡ chữ" }).click();
  await expect(page.locator(".lesson-article .markdown")).toHaveCSS(
    "font-size",
    "17px",
  );
  await page.keyboard.press("Escape");
  await expect(page.locator("#course-outline")).toBeVisible();
  await expect(page.locator(".lesson-code").first()).toContainText("PYTHON");
  const quiz = page.getByRole("region", { name: "Quiz cuối bài" });
  for (const [i, j] of [0, 1, 0].entries())
    await quiz.locator("fieldset").nth(i).getByRole("radio").nth(j).check();
  await quiz.getByRole("button", { name: "Chấm quiz" }).click();
  await expect(quiz).toContainText("Đúng 0/3");
  await page
    .getByRole("button", { name: "Hoàn thành bài học", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Đã hoàn thành", exact: true }),
  ).toBeDisabled();
  await page.goto("/dashboard");
  await expect(week).toContainText("1/4");
  const review = page.getByRole("region", { name: "Quiz cần ôn" });
  await review.getByRole("link", { name: /Rẽ nhánh/ }).click();
  await expect(page).toHaveURL(/dieu-kien#quiz$/);
  await expect(quiz).toBeInViewport();
  await quiz.getByRole("button", { name: "Làm lại quiz" }).click();
  for (const [i, j] of [1, 0, 2].entries())
    await quiz.locator("fieldset").nth(i).getByRole("radio").nth(j).check();
  await quiz.getByRole("button", { name: "Chấm quiz" }).click();
  await expect(quiz).toContainText("Đúng 3/3");
  await page.goto("/dashboard");
  await expect(review).toContainText("Chưa có câu sai");
});

test("course search handles Vietnamese and filters keep real links", async ({
  page,
}) => {
  await page.goto("/courses");
  await page.getByRole("searchbox").fill("python co ban");
  await page
    .getByRole("link", { name: /Python cơ bản/ })
    .first()
    .click();
  await page.getByLabel("Tìm bài trong khóa").fill("re nhanh");
  await expect(page.locator(".lesson-list li")).toHaveCount(1);
  await expect(page.locator(".lesson-list a")).toHaveAttribute(
    "href",
    pilotLesson,
  );
  await page.goto("/practice");
  await page.getByLabel("Tìm bài tập", { exact: true }).fill("nguong diem");
  await expect(page.locator(".practice-row")).toHaveCount(1);
  await expect(
    page.getByRole("link", { name: /Qua ngưỡng điểm/ }),
  ).toBeVisible();
});
