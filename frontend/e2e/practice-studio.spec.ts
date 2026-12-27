import { test, expect } from "@playwright/test";
import { registerLearner, pilotLesson } from "./helpers";

test("sample drafts stay separate, keyboard resize and sandbox console work", async ({
  page,
}) => {
  await page.goto("/playground");
  const editor = page.getByLabel("Mã HTML", { exact: true });
  await editor.fill("<p>Giữ lại</p>");
  const divider = page.getByRole("separator", {
    name: "Chiều rộng trình soạn thảo",
  });
  await divider.press("ArrowRight");
  await expect(divider).toHaveAttribute("aria-valuenow", "54");
  const samples = page.getByLabel("Mã mẫu");
  await samples.selectOption("counter");
  await editor.press("Control+Enter");
  const frame = page.frameLocator('iframe[title="Kết quả chạy thử Web"]');
  await frame.getByRole("button", { name: "Tăng một lượt" }).click();
  await expect(frame.getByLabel("Console")).toContainText("Lượt nhấn 1");
  await page.getByRole("button", { name: "Xem ở chiều rộng 375px" }).click();
  await expect(page.locator("iframe")).toHaveCSS("max-width", "375px");
  await samples.selectOption("hello");
  await expect(editor).toHaveValue("<p>Giữ lại</p>");
  await expect(page.locator("iframe")).toHaveCount(0);
});
test("offline grader and Tutor keep the editor usable and block sends", async ({
  page,
}) => {
  await registerLearner(page);
  await page.route("**/api/v1/me/learning/availability", (route) =>
    route.fulfill({
      json: { submissionsEnabled: false, tutorConfigured: false },
    }),
  );
  await page.goto("/practice");
  await expect(page.getByText(/Máy chấm đang tạm nghỉ/)).toBeVisible();
  await page.getByRole("link", { name: /Qua ngưỡng điểm/ }).click();
  await expect(page.getByText(/Máy chấm tạm ngừng nhận bài/)).toBeVisible();
  await expect(page.getByRole("button", { name: /^Nộp bài/ })).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Chạy thử", exact: true }),
  ).toBeDisabled();
  await page.locator(".cm-content[contenteditable=true]").fill("print(2)");
  await page.getByRole("button", { name: "Hỏi gia sư", exact: true }).click();
  await page.getByRole("button", { name: "Gợi ý bước đầu" }).click();
  await expect(
    page.getByRole("button", { name: "Gửi câu hỏi" }),
  ).toBeDisabled();
});
test("Tutor code is a filtered snapshot sent only after explicit confirmation", async ({
  page,
}) => {
  await registerLearner(page, true);
  await page.goto(pilotLesson);
  await page.getByRole("link", { name: /Qua ngưỡng điểm/ }).click();
  await page
    .locator(".cm-content[contenteditable=true]")
    .fill('api_key = "private"\nprint("person@example.test")');
  await page.getByRole("button", { name: "Hỏi gia sư", exact: true }).click();
  await page.getByRole("button", { name: "Gợi ý bước đầu" }).click();
  const attach = page.getByRole("button", { name: "Đính kèm mã đang viết" });
  await attach.click();
  const preview = page.getByLabel("Xem và sửa mã đính kèm");
  await expect(preview).toHaveValue('[redacted]\nprint("[email]")');
  await page.getByRole("button", { name: "Bỏ mã đính kèm" }).click();
  await expect(preview).toHaveCount(0);
  await attach.click();
  await preview.fill("print(42)");
  const sent = page.waitForRequest("**/api/v1/tutor/hints");
  await page.getByRole("button", { name: "Gửi câu hỏi" }).click();
  expect((await sent).postDataJSON().question).toMatch(
    /Mã đang thử:\nprint\(42\)$/,
  );
  await expect(page.getByText("Gợi ý bậc 1", { exact: true })).toBeVisible();
  await expect(preview).toHaveCount(0);
});
