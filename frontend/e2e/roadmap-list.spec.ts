import { expect, test } from "@playwright/test";
import { pilotCourse } from "./helpers";

test("a guest can switch roadmap views and open a starting step using the keyboard", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(`/roadmaps/${pilotCourse}`);
  const graph = page.getByRole("region", { name: "Sơ đồ lộ trình" });
  const list = page.getByRole("region", { name: "Danh sách lộ trình" });
  const listToggle = page.getByRole("button", {
    name: "Danh sách",
    exact: true,
  });
  await expect(graph.getByText("Điểm bắt đầu").first()).toBeVisible();
  await listToggle.press("Enter");
  await expect(listToggle).toHaveAttribute("aria-pressed", "true");
  await expect(graph).toHaveCount(0);
  await expect(
    list.getByRole("region", { name: "Beginner", exact: true }),
  ).toBeVisible();
  await expect(list.getByText("Tiên quyết: Không có").first()).toBeVisible();
  await expect(list.getByText("Chưa có dữ liệu tiến độ").first()).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
  await page.getByRole("button", { name: "Sơ đồ", exact: true }).press("Space");
  await expect(graph).toBeVisible();
  await listToggle.press("Enter");
  const startingStep = list
    .locator("li")
    .filter({ hasText: "Điểm bắt đầu" })
    .getByRole("link")
    .first();
  const destination = await startingStep.getAttribute("href");
  expect(destination).toBeTruthy();
  await startingStep.press("Enter");
  await expect(page).toHaveURL(new URL(destination!, page.url()).href);
});
