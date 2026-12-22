import { expect, test } from "@playwright/test";
import { pilotLesson } from "./helpers";

test("guests can vote with the keyboard on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(pilotLesson);
  const feedback = page.getByRole("region", {
    name: "Bài này có giúp bạn không?",
  });
  await feedback.getByRole("button", { name: "Có, hữu ích" }).press("Enter");
  await expect(feedback.getByRole("status")).toHaveText(
    "Cảm ơn bạn đã phản hồi.",
  );
});
