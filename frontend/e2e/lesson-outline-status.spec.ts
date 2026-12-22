import { expect, test } from "@playwright/test";
import { pilotCourse, pilotLesson, registerLearner, writeApi } from "./helpers";

test("mobile outline distinguishes progress from the current lesson", async ({
  page,
}) => {
  await registerLearner(page);
  const first = `courses/${pilotCourse}/lessons/xin-chao-python`;
  expect(
    (
      await writeApi(
        page.request,
        `/me/learning/${first}`,
        { status: "COMPLETED" },
        "PUT",
      )
    ).ok(),
  ).toBeTruthy();
  const writes: string[] = [];
  page.on("request", (request) => {
    if (
      request.method() === "PUT" &&
      request.url().endsWith(`/api/v1/me/learning${pilotLesson}`)
    ) {
      writes.push(request.postDataJSON().status);
    }
  });
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(pilotLesson);
  const toggle = page.getByRole("button", { name: "Mục lục khóa học" });
  await toggle.press("Enter");
  const outline = page.locator("#course-outline .course-outline");
  const current = outline.getByRole("link", { current: "page" });
  await expect(current).toContainText("Đang học");
  const firstLesson = outline.locator(`a[href="/${first}"]`);
  await expect(firstLesson).toContainText("Đã hoàn thành");
  await expect(
    outline.getByRole("link", { name: /Chưa bắt đầu/ }).first(),
  ).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Đường dẫn" }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
  expect(writes).toEqual(["IN_PROGRESS"]);
  await firstLesson.press("Enter");
  await expect(page).toHaveURL(new RegExp(`/${first}$`));
});

test("the guest outline does not guess personal progress", async ({ page }) => {
  await page.goto(pilotLesson);
  const outline = page.locator("#course-outline .course-outline");
  await expect(outline.getByRole("link", { current: "page" })).toBeVisible();
  await expect(
    outline.getByRole("link", { name: /Chưa bắt đầu|Đang học|Đã hoàn thành/ }),
  ).toHaveCount(0);
});
