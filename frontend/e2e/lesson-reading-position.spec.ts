import { expect, test } from "@playwright/test";
import { pilotLesson } from "./helpers";

test("a saved reading position resumes only on request and can be cleared or disabled", async ({
  page,
}) => {
  const key = `edusky:lesson-reading:v1:guest:${pilotLesson.replace(/^\/courses\//, "").replace("/lessons/", "/")}`;
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(pilotLesson);
  await expect(page.getByText(/Ước tính \d+ phút đọc/)).toBeVisible();
  const toggle = page.getByRole("checkbox", {
    name: "Lưu vị trí bài này trong tab",
  });
  await expect(toggle).toBeChecked();
  await page.locator(".lesson-article .markdown").evaluate((element) => {
    window.scrollTo({
      top: window.scrollY + element.getBoundingClientRect().top + 140,
      behavior: "instant",
    });
  });
  await expect
    .poll(() =>
      page.evaluate((entry) => Number(sessionStorage.getItem(entry)), key),
    )
    .toBeGreaterThan(100);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await page.reload();
  const resume = page.getByRole("button", {
    name: "Tiếp tục từ vị trí đã lưu",
  });
  await expect(resume).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBeLessThan(100);
  await resume.press("Enter");
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBeGreaterThan(100);
  await page.getByRole("button", { name: "Xóa vị trí" }).click();
  await expect(resume).toHaveCount(0);
  await expect
    .poll(() => page.evaluate((entry) => sessionStorage.getItem(entry), key))
    .toBeNull();
  await toggle.uncheck();
  await page.reload();
  await expect(toggle).not.toBeChecked();
  await expect(resume).toHaveCount(0);
});
