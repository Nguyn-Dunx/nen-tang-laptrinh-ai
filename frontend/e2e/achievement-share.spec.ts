import { expect, test } from "@playwright/test";
import { pilotLesson, registerLearner, writeApi } from "./helpers";

test("an earned badge can be previewed and downloaded without account details", async ({
  page,
}) => {
  const account = await registerLearner(page);
  await page.setViewportSize({ width: 360, height: 800 });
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
  await page.goto("/dashboard");
  const share = page.getByRole("button", { name: "Chia sẻ Bài học đầu tiên" });
  await expect(
    page.getByRole("button", { name: "Chia sẻ Khóa học đầu tiên" }),
  ).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Tải ảnh" })).toHaveCount(0);
  await share.press("Enter");
  const preview = page.getByRole("dialog", { name: "Xem trước thẻ chia sẻ" });
  const image = preview.getByRole("img", { name: /EduSky\. Bài học đầu tiên/ });
  await expect(image).toBeVisible();
  await expect
    .poll(() =>
      image.evaluate((element: HTMLImageElement) => element.naturalWidth),
    )
    .toBe(880);
  await expect(preview).not.toContainText(account.email);
  const download = page.waitForEvent("download");
  await preview.getByRole("link", { name: "Tải ảnh" }).press("Enter");
  expect((await download).suggestedFilename()).toBe("edusky-huy-hieu.png");
  await page.keyboard.press("Escape");
  await expect(preview).toHaveCount(0);
  await expect(share).toBeFocused();
});
