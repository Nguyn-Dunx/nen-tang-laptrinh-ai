import { expect, test } from "@playwright/test";
import { fillCredentials, testPassword } from "./helpers";

test("Admin exports live content, reviews duplicates, imports an older edition as a draft and checks the log", async ({
  page,
}) => {
  await page.goto("/login?returnTo=%2Fadmin%2Froadmaps");
  await fillCredentials(page, process.env.E2E_ADMIN_EMAIL!, testPassword);
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  await btn("Đăng nhập").click();
  await btn("Nhập / Xuất").click();
  const modal = page.getByRole("dialog", { name: "Chuyển dữ liệu lộ trình" });
  await btn("Xuất tệp").click();
  await modal.getByRole("combobox").selectOption("java");
  const file = page.waitForEvent("download");
  await btn("Tải gói JSON").click();
  const download = await file;
  expect(download.suggestedFilename()).toMatch(/^edusky-transfer-java-.*json$/);
  const path = await download.path();
  const input = modal.locator("input[type=file]");
  await btn("Nhập tệp").click();
  await input.setInputFiles({
    name: "broken.json",
    mimeType: "application/json",
    buffer: Buffer.from("{}"),
  });
  await btn("Kiểm tra tệp").click();
  await expect(modal.getByRole("alert")).toBeVisible();
  await input.setInputFiles(path);
  await btn("Kiểm tra tệp").click();
  await expect(modal).toContainText("Không cần nhập lại");
  await btn("Đóng").click();
  await btn("Thông tin").click();
  const title = page.getByLabel("Tên lộ trình", { exact: true });
  await title.fill("Java Backend II");
  await expect(btn("Nhập / Xuất")).toBeDisabled();
  await btn("Lưu nháp").click();
  await expect(page.getByText(/Lưu nháp thành công/)).toBeVisible();
  page.once("dialog", (d) => void d.accept());
  await btn("Xuất bản").click();
  await expect(page.getByText(/Xuất bản thành công/)).toBeVisible();
  await btn("Nhập / Xuất").click();
  await input.setInputFiles(path);
  await btn("Kiểm tra tệp").click();
  await expect(modal).toContainText("Nháp cập nhật");
  const commit = btn("Xác nhận nhập 1 bản nháp");
  await expect(commit).toBeDisabled();
  await modal.getByRole("checkbox").check();
  await commit.click();
  await expect(modal).toContainText("Đã nhập 1 bản nháp");
  await btn("Mở danh sách đã cập nhật").click();
  await btn("Thông tin").click();
  await expect(title).toHaveValue("Java Backend");
  const response = await page.request.get("/api/v1/careers");
  const tracks = (await response.json()) as { track: string; name: string }[];
  expect(tracks.find((t) => t.track === "java")?.name).toBe("Java Backend II");
  await btn("Nhập / Xuất").click();
  await btn("Lịch sử nhập").click();
  await expect(modal.getByRole("listitem").first()).toContainText("java");
  await download.delete();
});
