import { expect, test } from "@playwright/test";
import { pilotLesson, registerLearner } from "./helpers";

test.use({ viewport: { width: 1440, height: 900 } });
const privateNote = "Kiểm tra cả trường hợp bằng 5.\n<code>điều kiện</code>";
const notebookUrl = "/api/v1/me/learning" + pilotLesson + "/notebook";

test("guest reads the lesson without access to notebook data", async ({
  page,
}) => {
  await page.goto(pilotLesson);
  await expect(
    page.getByRole("link", { name: /Qua ngưỡng điểm/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Sổ tay bài học" }),
  ).toHaveCount(0);
  expect((await page.request.get(notebookUrl)).status()).toBe(401);
});

test("learner saves a private note and bookmark, returns from dashboard and deletes them separately", async ({
  page,
}) => {
  await registerLearner(page);
  await page.goto(pilotLesson);
  const tools = page.getByRole("region", { name: "Sổ tay bài học" });
  await tools.getByRole("button", { name: "Đánh dấu bài" }).click();
  await expect(
    tools.getByRole("button", { name: "Đã đánh dấu" }),
  ).toHaveAttribute("aria-pressed", "true");
  await tools.getByRole("button", { name: "Viết ghi chú" }).click();
  const editor = tools.getByLabel("Ghi chú cá nhân");
  await editor.fill(privateNote);
  await editor.press("Control+Enter");
  await expect(tools.getByRole("status")).toHaveText("Đã lưu ghi chú.");
  await page.goto("/dashboard");
  const shelf = page.getByRole("region", { name: "Sổ tay của tôi" });
  await expect(shelf).toContainText("Đã đánh dấu · Có ghi chú");
  await expect(shelf).not.toContainText("Kiểm tra cả");
  await shelf.getByRole("link").click();
  await expect(editor).toHaveValue(privateNote);
  await tools.getByRole("button", { name: "Đã đánh dấu" }).click();
  await expect(
    tools.getByRole("button", { name: "Đánh dấu bài" }),
  ).toBeEnabled();
  await page.reload();
  await expect(editor).toHaveValue(privateNote);
  page.once("dialog", (dialog) => void dialog.dismiss());
  const remove = tools.getByRole("button", { name: "Xóa ghi chú" });
  await remove.click();
  await expect(editor).toHaveValue(privateNote);
  page.once("dialog", (dialog) => void dialog.accept());
  await remove.click();
  await expect(editor).toHaveValue("");
  await page.goto("/dashboard");
  await expect(shelf).toContainText("Đánh dấu bài hoặc viết ghi chú");
});

test("a stale tab cannot overwrite a newer note and the unsaved text is kept on conflict", async ({
  page,
  context,
}) => {
  await registerLearner(page);
  await page.goto(pilotLesson);
  const other = await context.newPage();
  await other.goto(pilotLesson);
  for (const tab of [page, other]) {
    await tab.getByRole("button", { name: "Viết ghi chú" }).click();
  }
  await page.getByLabel("Ghi chú cá nhân").fill("Bản đã lưu");
  await page.getByRole("button", { name: "Lưu ghi chú" }).click();
  await expect(
    page.getByText("Đã lưu ghi chú.", { exact: true }),
  ).toBeVisible();
  const editor = other.getByLabel("Ghi chú cá nhân");
  await editor.fill("Bản cũ");
  await other.getByRole("button", { name: "Lưu ghi chú" }).click();
  await expect(
    other.getByRole("alert").filter({ hasText: "tab khác" }),
  ).toBeVisible();
  await expect(editor).toHaveValue("Bản cũ");
  other.once("dialog", (dialog) => void dialog.accept());
  await other.getByRole("button", { name: "Tải bản mới" }).click();
  await expect(editor).toHaveValue("Bản đã lưu");
  expect((await (await page.request.get(notebookUrl)).json()).note).toBe(
    "Bản đã lưu",
  );
  await other.close();
});
