import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { fillCredentials, testPassword } from "./helpers";

test("learner registration opens the learning space and author drafts stay outside it", async ({
  page,
}) => {
  await page.goto("/register");
  await fillCredentials(
    page,
    `role-learner-${randomUUID()}@example.test`,
    testPassword,
  );
  await page
    .getByRole("button", { name: "Tạo tài khoản", exact: true })
    .click();
  await expect(page).toHaveURL(/\/dashboard$/);
  const onboarding = page.getByRole("region", { name: "Kế hoạch cá nhân" });
  await expect(onboarding.getByLabel("Khóa muốn học")).toBeVisible();
  await onboarding.getByRole("button", { name: "Để sau" }).click();
  await expect(
    onboarding.getByRole("button", { name: "Tạo kế hoạch" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Góc học tập", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("banner").getByText("Học viên", { exact: true }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("navigation", { name: "Điều hướng chính" })
      .getByRole("link", { name: "Bàn biên soạn", exact: true }),
  ).toHaveCount(0);

  await page.goto("/author");
  await expect(
    page.getByRole("heading", { name: "Bàn biên soạn dành cho tác giả" }),
  ).toBeVisible();
  await expect(
    page.getByRole("textbox", { name: "Nội dung Markdown" }),
  ).toHaveCount(0);

  await page.goto("/account");
  await page
    .getByRole("main")
    .getByRole("button", { name: "Đăng xuất" })
    .click();
  await expect(page).toHaveURL("/");
  await expect(
    page.getByRole("banner").getByRole("link", { name: "Đăng nhập" }),
  ).toBeVisible();
});

test("author opens a dedicated workspace, saves and exports a draft, and stays outside admin", async ({
  page,
}) => {
  const email = process.env.E2E_AUTHOR_EMAIL;
  if (!email) throw new Error("Run npm run e2e to provision the test author");
  await page.goto("/login");
  await fillCredentials(page, email, testPassword);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page).toHaveURL(/\/author$/);
  await expect(
    page.getByRole("heading", { name: "Bàn biên soạn", exact: true }),
  ).toBeVisible();
  const navigation = page.getByRole("navigation", { name: "Điều hướng chính" });
  await expect(
    navigation.getByRole("link", { name: "Bàn biên soạn", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await expect(
    navigation.getByRole("link", { name: "Góc học tập", exact: true }),
  ).toHaveCount(0);
  expect((await page.request.get("/api/v1/admin/courses")).status()).toBe(403);

  await page
    .getByRole("tab", { name: "Soạn ngoại tuyến & Tệp gửi duyệt" })
    .click();
  await page
    .getByRole("textbox", { name: "Tiêu đề bài học" })
    .fill("Vòng lặp đầu tiên");
  await page
    .getByRole("textbox", { name: "Nội dung Markdown" })
    .fill("## Mục tiêu\n\nHiểu cách lặp lại một thao tác.");
  await page.getByRole("button", { name: "Xem trước", exact: true }).click();
  await expect(
    page
      .getByRole("region", { name: "Xem trước bài học" })
      .getByRole("heading", { name: "Mục tiêu" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Lưu bản thảo" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Đã lưu bản thảo trong tab này",
  );

  await page.reload();
  await expect(
    page.getByRole("textbox", { name: "Tiêu đề bài học" }),
  ).toHaveValue("Vòng lặp đầu tiên");
  const exporting = page.waitForEvent("download");
  await page.getByRole("button", { name: "Tải Markdown" }).click();
  const download = await exporting;
  expect(download.suggestedFilename()).toBe("vong-lap-dau-tien.md");
  expect(await readFile(await download.path(), "utf8")).toMatch(
    /^# Vòng lặp đầu tiên\n\n## Mục tiêu/,
  );

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Mở điều hướng" }).click();
  await expect(
    page
      .getByRole("navigation", { name: "Điều hướng trên điện thoại" })
      .getByText("Tác giả", { exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page
    .getByRole("banner")
    .getByRole("button", { name: "Đăng xuất" })
    .click();
  await expect(page).toHaveURL("/");
  expect(
    await page.evaluate(() =>
      Object.keys(sessionStorage).filter((key) =>
        key.startsWith("edusky:author-drafts:"),
      ),
    ),
  ).toEqual([]);
});
