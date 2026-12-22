import { expect, test } from "@playwright/test";
import { pilotLesson, registerLearner, writeApi } from "./helpers";

test("weekly goals can be enabled, updated and turned off on mobile", async ({
  page,
}) => {
  await registerLearner(page);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/dashboard");
  const goal = page.getByRole("region", { name: "Mục tiêu học tập tuần" });
  const days = goal.getByLabel("Ngày học mỗi tuần");
  await days.selectOption("2");
  await goal.getByRole("button", { name: "Lưu mục tiêu" }).press("Enter");
  await expect(goal.getByText("0/2 ngày học")).toBeVisible();
  expect(
    (
      await writeApi(
        page.request,
        `/me/learning${pilotLesson}`,
        { status: "COMPLETED" },
        "PUT",
      )
    ).ok(),
  ).toBeTruthy();
  await page.reload();
  await expect(goal.getByText("1/2 ngày học")).toBeVisible();
  await days.selectOption("0");
  await goal.getByRole("button", { name: "Lưu mục tiêu" }).press("Enter");
  await expect(goal.getByText("Mục tiêu đang tắt.")).toBeVisible();
  await page.reload();
  await expect(days).toHaveValue("0");
});
