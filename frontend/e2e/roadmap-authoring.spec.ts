import { expect, test, type Page } from "@playwright/test";
import { fillCredentials, testPassword } from "./helpers";

async function staffLogin(
  page: Page,
  role: "ADMIN" | "AUTHOR",
  destination: string,
) {
  const email = process.env[`E2E_${role}_EMAIL`];
  if (!email) throw new Error(`Provision the test ${role} with npm run e2e`);
  await page.goto(`/login?returnTo=${encodeURIComponent(destination)}`);
  await fillCredentials(page, email, testPassword);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`${destination}$`));
}

test("the public roadmap shows a branching graph, prerequisites and a usable mobile layout", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/roadmaps?view=skills");
  const graph = page.getByRole("region", { name: "Sơ đồ lộ trình" });
  await expect(
    graph.getByRole("region", { name: "Senior", exact: true }),
  ).toBeVisible();
  await expect(graph.locator("svg > path[marker-end]")).toHaveCount(7);
  await graph.getByRole("button", { name: "Ứng dụng Frontend" }).click();
  const details = page.getByRole("complementary", {
    name: "Năng lực được chọn",
  });
  await expect(
    details.getByRole("button", { name: "Nền tảng Web" }),
  ).toBeVisible();
  await details.getByRole("button", { name: "Nền tảng Web" }).click();
  await expect(
    details.getByRole("link", { name: "Mở Web Try it" }),
  ).toHaveAttribute("href", "/playground");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});

test("admin creates and moves roadmap nodes, rejects a cycle and restores the local draft", async ({
  page,
}) => {
  await staffLogin(page, "ADMIN", "/admin/roadmaps/practice");
  await page.getByLabel("Tên lộ trình").fill("Lộ trình kiểm thử");
  const graph = page.getByRole("region", { name: "Sơ đồ lộ trình" });
  const editor = page.getByRole("complementary", { name: "Chỉnh sửa nút" });
  await page.getByRole("button", { name: "Thêm nút" }).click();
  await editor.getByLabel("Tên nút").fill("Tư duy");
  await editor.getByRole("button", { name: "Lưu thông tin" }).click();
  await page.getByRole("button", { name: "Thêm nút" }).click();
  await editor.getByLabel("Tên nút").fill("Thiết kế Web");
  await editor.getByRole("button", { name: "Lưu thông tin" }).click();
  await graph
    .locator("[data-roadmap-node]")
    .filter({ hasText: "Thiết kế Web" })
    .locator("[draggable=true]")
    .dragTo(graph.getByRole("region", { name: "Foundation", exact: true }));
  await expect(editor.getByLabel("Cấp độ")).toHaveValue("Foundation");
  await graph.getByRole("button", { name: "Tư duy", exact: true }).click();
  await editor
    .getByLabel("Nối đến nút")
    .selectOption({ label: "Thiết kế Web · Foundation" });
  await editor.getByRole("button", { name: "Tạo liên kết" }).click();
  await graph
    .getByRole("button", { name: "Thiết kế Web", exact: true })
    .click();
  await editor
    .getByLabel("Nối đến nút")
    .selectOption({ label: "Tư duy · Beginner" });
  await editor.getByRole("button", { name: "Tạo liên kết" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "vòng lặp tiên quyết" }),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Tên lộ trình")).toHaveValue(
    "Lộ trình kiểm thử",
  );
  await expect(graph.locator("svg > path[marker-end]")).toHaveCount(1);
  await expect(
    graph
      .getByRole("region", { name: "Foundation", exact: true })
      .getByRole("button", { name: "Thiết kế Web" }),
  ).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});

test("an author exports a course review package and admin returns a revision request", async ({
  page,
  browser,
}) => {
  await staffLogin(page, "AUTHOR", "/author");
  await page
    .getByRole("tab", { name: "Soạn ngoại tuyến & Tệp gửi duyệt" })
    .click();
  await page.getByLabel("Loại nội dung").selectOption("COURSE");
  await page.getByLabel("Tiêu đề bản thảo").fill("Khóa học thử nghiệm");
  await page.getByRole("button", { name: "Chèn mẫu khóa học" }).click();
  await expect(page.getByLabel("Nội dung Markdown")).toHaveValue(
    /Kết quả học tập/,
  );
  const packageDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Tải gói gửi duyệt" }).click();
  const packageFile = await (await packageDownload).path();
  const admin = await browser.newPage();
  try {
    await staffLogin(admin, "ADMIN", "/admin/reviews");
    await admin.getByRole("tab", { name: "Rà soát gói tệp (.json)" }).click();
    await admin.getByLabel("Tệp gửi duyệt").setInputFiles(packageFile);
    await expect(
      admin.getByRole("heading", { name: "Khóa học thử nghiệm" }),
    ).toBeVisible();
    await admin
      .getByLabel("Nhận xét")
      .fill("Bổ sung yêu cầu về kiến thức đầu vào.");
    const feedbackDownload = admin.waitForEvent("download");
    await admin.getByRole("button", { name: "Tải phản hồi" }).click();
    await page
      .getByLabel("Tệp phản hồi duyệt")
      .setInputFiles(await (await feedbackDownload).path());
    await expect(
      page.getByRole("region", { name: "Phản hồi duyệt" }),
    ).toContainText("Bổ sung yêu cầu về kiến thức đầu vào.");
  } finally {
    await admin.close();
  }
});
