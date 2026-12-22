import { expect, test } from "@playwright/test";

test("mobile guests can open global search and filter results by type", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/courses");
  await page.getByRole("button", { name: "Mở điều hướng" }).press("Enter");
  await page
    .getByRole("navigation", { name: "Điều hướng trên điện thoại" })
    .getByRole("link", { name: "Tìm kiếm" })
    .press("Enter");
  await page.getByRole("searchbox", { name: "Từ khóa" }).fill("ngưỡng");
  await page.getByLabel("Loại nội dung").selectOption("EXERCISE");
  await page
    .getByRole("button", { name: "Tìm kiếm", exact: true })
    .press("Enter");
  const results = page.getByRole("region", { name: "Kết quả tìm kiếm" });
  const exercise = results.getByRole("link", { name: "Qua ngưỡng điểm" });
  await expect(exercise).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
  await exercise.press("Enter");
  await expect(page).toHaveURL(/\/exercises\/\d+/);
});
