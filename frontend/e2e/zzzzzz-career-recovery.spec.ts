import { expect, test, type Page } from "@playwright/test";
import { fillCredentials, testPassword } from "./helpers";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
test.beforeEach(async ({ page }) => {
  await page.goto("/login?returnTo=%2Fadmin%2Froadmaps");
  await fillCredentials(page, process.env.E2E_ADMIN_EMAIL!, testPassword);
  await button(page, "Đăng nhập").click();
  await expect(button(page, "Nhập / Xuất")).toBeEnabled();
});

test("filter, restore privately and permanently remove an unused archived draft only with a matching slug", async ({
  page,
}) => {
  const btn = (name: string) => button(page, name);
  await btn("Tạo lộ trình").click();
  await page.getByLabel("Tên lộ trình", { exact: true }).fill("Temporary");
  await page
    .getByLabel("Đường dẫn lộ trình", { exact: true })
    .fill("temporary");
  await btn("Lưu nháp").click();
  const manage = btn("Thao tác với Temporary");
  await manage.click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Lưu trữ lộ trình" }).click();
  await expect(dialog).toHaveCount(0);
  await page.getByLabel("Lọc trạng thái").selectOption("4");
  await manage.click();
  await btn("Khôi phục thành bản nháp").click();
  await expect(dialog).toHaveCount(0);
  await page.getByLabel("Lọc trạng thái").selectOption("3");
  await manage.click();
  await dialog.getByRole("button", { name: "Lưu trữ lộ trình" }).click();
  await expect(dialog).toHaveCount(0);
  await manage.click();
  await btn("Xóa vĩnh viễn").click();
  await dialog.getByRole("textbox").fill("wrong");
  await expect(btn("Xác nhận xóa vĩnh viễn")).toBeDisabled();
  await dialog.getByRole("textbox").fill("temporary");
  await btn("Xác nhận xóa vĩnh viễn").click();
  await expect(manage).toHaveCount(0);
  await page.reload();
  await expect(btn("Nhập / Xuất")).toBeEnabled();
  await expect(manage).toHaveCount(0);
});

test("all five archived careers require approval and import together as private drafts", async ({
  page,
}) => {
  const btn = (name: string) => button(page, name);
  await btn("Nhập / Xuất").click();
  await btn("Xuất tệp").click();
  const downloading = page.waitForEvent("download");
  await btn("Tải gói JSON").click();
  const file = await downloading;
  await btn("Đóng").click();
  const modal = page.getByRole("dialog");
  const published = await page.request.get("/api/v1/careers");
  const slugs = new Set(
    ((await published.json()) as { track: string }[]).map((r) => r.track),
  );
  expect(slugs.size).toBe(5);
  for (const slug of slugs) {
    await page.getByLabel("Tìm lộ trình").fill(slug);
    await page
      .getByRole("button", { name: /^Thao tác với / })
      .first()
      .click();
    await modal.getByRole("button", { name: "Lưu trữ lộ trình" }).click();
    await expect(modal).toHaveCount(0);
  }
  expect(await (await page.request.get("/api/v1/careers")).json()).toHaveLength(
    0,
  );
  await btn("Nhập / Xuất").click();
  await modal.locator("input[type=file]").setInputFiles(await file.path());
  await btn("Kiểm tra tệp").click();
  const all = btn("Áp dụng cho cả 5 lộ trình");
  await all.click();
  const confirm = btn("Xác nhận nhập 5 bản nháp");
  await expect(confirm).toBeDisabled();
  await modal.getByRole("checkbox").last().check();
  await expect(confirm).toBeEnabled();
  await modal.getByRole("checkbox").first().uncheck();
  await expect(confirm).toBeDisabled();
  await all.click();
  await modal.getByRole("checkbox").last().check();
  await confirm.click();
  await expect(modal).toContainText("Đã nhập 5 bản nháp");
  await btn("Mở danh sách đã cập nhật").click();
  await expect(btn("Nhập / Xuất")).toBeEnabled();
  await page.getByLabel("Lọc trạng thái").selectOption("3");
  await expect(
    page.getByRole("button", { name: /^Thao tác với / }),
  ).toHaveCount(5);
  expect(await (await page.request.get("/api/v1/careers")).json()).toHaveLength(
    0,
  );
  await file.delete();
});
