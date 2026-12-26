import { expect, test } from "@playwright/test";
import { pilotLesson, registerLearner } from "./helpers";

test("landing lab applies safe CSS values, resets and adapts to small screens", async ({
  page,
}) => {
  await page.goto("/");
  const lab = page.getByRole("region", { name: "Thử viết CSS" });
  await lab.getByRole("button", { name: "Màu tím" }).click();
  const color = lab.getByLabel("Mã màu CSS");
  await expect(color).toHaveValue("#b49bff");
  await color.fill("#bad!");
  await expect(color).toHaveAttribute("aria-invalid", "true");
  await lab.getByLabel("Độ bo góc").fill("44");
  await expect(lab.locator('[style*="border-radius"]')).toHaveCSS(
    "border-radius",
    "44px",
  );
  await lab.getByRole("button", { name: "Đặt lại" }).click();
  await expect(color).toHaveValue("#ffbf40");
  await page.setViewportSize({ width: 360, height: 800 });
  await expect(
    page
      .locator("main")
      .getByRole("link", { name: /Python cơ bản/ })
      .first(),
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
});

test("plan survives reload, chooses practice, heatmap and targeted retry update after quiz", async ({
  page,
}) => {
  await registerLearner(page);
  await page.goto("/dashboard");
  const plan = page.getByRole("region", { name: "Kế hoạch cá nhân" });
  await plan.getByRole("button", { name: "Tạo kế hoạch" }).click();
  await plan.getByLabel("Kinh nghiệm").selectOption("FAMILIAR");
  await plan.getByLabel("Mục tiêu").selectOption("PRACTICE");
  await plan.getByRole("button", { name: "Lưu kế hoạch" }).click();
  await expect(plan.getByRole("link")).toHaveAttribute(
    "href",
    /^\/exercises\//,
  );
  await page.reload();
  await expect(plan).toContainText("Đã học cơ bản");
  await page.goto(pilotLesson);
  const quiz = page.getByRole("region", { name: "Quiz cuối bài" });
  for (const [i, n] of [1, 0, 0].entries())
    await quiz.locator("fieldset").nth(i).getByRole("radio").nth(n).check();
  const correct = quiz.locator('[data-outcome="correct"]');
  const wrong = quiz.locator('[data-outcome="wrong"]');
  const chosen = quiz.locator("label:has(input:checked)");
  await expect(chosen.first()).toHaveCSS(
    "background-color",
    "rgb(234, 243, 255)",
  );
  await expect(quiz.locator("[data-outcome]")).toHaveCount(0);
  await quiz.getByRole("button", { name: "Chấm quiz" }).click();
  await expect(quiz).toContainText("Đúng 2/3");
  await expect(correct).toHaveCount(3);
  await expect(wrong).toHaveCount(1);
  await expect(wrong).toContainText("Sai");
  await expect(wrong).toHaveCSS("color", "rgb(180, 35, 48)");
  await expect(wrong).toHaveCSS("background-color", "rgb(255, 241, 242)");
  await expect(wrong).toHaveCSS("border-top-color", "rgb(180, 35, 48)");
  for (const answer of await correct.all()) {
    await expect(answer).toHaveCSS("color", "rgb(21, 115, 68)");
    await expect(answer).toHaveCSS("background-color", "rgb(237, 248, 240)");
    await expect(answer).toHaveCSS("border-top-color", "rgb(21, 115, 68)");
  }
  await page.goto("/dashboard");
  const activity = page.getByRole("region", { name: "Hoạt động 13 tuần" });
  await expect(activity).toContainText("1 ngày liên tiếp");
  await expect(activity.locator("output")).toContainText("1 bài");
  await activity.locator("button[aria-pressed=true]").press("ArrowLeft");
  await expect(activity.locator("output")).toContainText("0 bài");
  const review = page.getByRole("region", { name: "Quiz cần ôn" });
  await review.getByText("Ôn 1 câu sai").click();
  await expect(review.getByRole("listitem")).toHaveCount(1);
  await review.getByRole("link", { name: /Xem giải thích/ }).click();
  await expect(wrong).toHaveCSS("color", "rgb(180, 35, 48)");
  await quiz.getByRole("button", { name: "Ôn câu sai" }).click();
  await expect(quiz.locator("[data-outcome]")).toHaveCount(0);
  await expect(quiz.locator("fieldset")).toHaveCount(1);
  await quiz.getByRole("radio").nth(2).check();
  await quiz.getByRole("button", { name: "Chấm quiz" }).click();
  await expect(quiz).toContainText("Đúng 3/3");
  await expect(wrong).toHaveCount(0);
  await expect(correct).toHaveCount(3);
  await page
    .getByRole("button", { name: "Hoàn thành bài học", exact: true })
    .click();
  const summary = page.getByRole("region", { name: "Tổng kết bài học" });
  await expect(summary).toContainText("3/3 câu đúng");
  await expect(summary).toContainText("Đạt 0/1");
  await page.goto("/dashboard");
  await expect(activity.locator("output")).toContainText("1 bài");
  await expect(review).toContainText("Chưa có câu sai");
});

test("signed-in Python and Web drafts reopen in another tab and clear on logout", async ({
  page,
  context,
}) => {
  await registerLearner(page);
  await page.goto("/playground");
  const html = "<p>Bản nháp Web</p>";
  await page.getByRole("textbox", { name: "Mã HTML" }).fill(html);
  await expect(page.getByText("Đã lưu trên trình duyệt")).toBeVisible();
  await page.goto(pilotLesson);
  await page.getByRole("link", { name: /Qua ngưỡng điểm/ }).click();
  const editor = ".cm-content[contenteditable=true]";
  const source = "print(712)";
  await page.locator(editor).fill(source);
  await expect(page.getByText("Đã lưu trên trình duyệt")).toBeVisible();
  const exercise = page.url();
  const second = await context.newPage();
  await page.close();
  await second.goto(exercise);
  await expect(second.locator(editor)).toHaveText(source);
  await second.goto("/playground");
  await expect(second.getByRole("textbox", { name: "Mã HTML" })).toHaveValue(
    html,
  );
  await second
    .getByRole("button", { name: "Đăng xuất", exact: true })
    .first()
    .click();
  await expect(
    second.getByRole("link", { name: "Đăng nhập", exact: true }).first(),
  ).toBeVisible();
  expect(
    await second.evaluate(() =>
      Object.keys(localStorage).filter((k) => k.startsWith("edusky:exercise:")),
    ),
  ).toEqual([]);
});
