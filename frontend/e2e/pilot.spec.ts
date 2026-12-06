import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

const lessonPath = "/courses/python-co-ban/lessons/dieu-kien";
const password = "e2e-only-password-long";
const solution = 'print("PASS" if int(input()) >= 5 else "RETRY")';

async function fillCredentials(page: Page, email: string, value: string) {
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Mật khẩu", { exact: true }).fill(value);
}

test("learner opens a lesson, submits Python and restores the result from history", async ({
  page,
}) => {
  await page.goto(`/register?returnTo=${encodeURIComponent(lessonPath)}`);
  await fillCredentials(page, `learner-${randomUUID()}@example.test`, password);
  await page
    .getByRole("button", { name: "Tạo tài khoản", exact: true })
    .click();
  await expect(page).toHaveURL(new RegExp(`${lessonPath}$`));
  await page.getByRole("link", { name: /Qua ngưỡng điểm/ }).click();

  await page.locator(".cm-content[contenteditable=true]").fill(solution);
  await page.getByRole("button", { name: /^Nộp bài/ }).click();
  const result = page.getByRole("tabpanel", { name: "Kết quả" });
  await expect(
    result.getByRole("strong").filter({ hasText: /^Bài làm chính xác$/ }),
  ).toBeVisible();
  await expect(result.getByText(/100\/100 điểm/)).toBeVisible();

  await page.reload();
  await page.getByRole("tab", { name: "Lịch sử nộp" }).click();
  const history = page.getByRole("tabpanel", { name: "Lịch sử nộp" });
  await expect(
    history.getByRole("row").filter({ hasText: "Bài làm chính xác" }),
  ).toBeVisible();
});

test("admin publishes a draft lesson and course and a guest can open the result", async ({
  page,
  browser,
}) => {
  const email = process.env.E2E_ADMIN_EMAIL;
  const adminPassword = process.env.E2E_ADMIN_PASSWORD;
  if (!email || !adminPassword)
    throw new Error("Run npm run e2e to provision the test admin");
  const course = `qa-${randomUUID().slice(0, 8)}`;
  await page.goto("/login?returnTo=%2Fadmin%2Fcourses");
  await fillCredentials(page, email, adminPassword);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/courses$/);

  const draft = page.getByRole("region", { name: "Tạo khóa học" });
  await draft.locator("input[name=title]").fill("Pilot QA Course");
  await draft.locator("input[name=slug]").fill(course);
  await draft
    .getByLabel("Mô tả ngắn")
    .fill("A course created by the isolated browser test.");
  await draft.getByRole("button", { name: "Tạo bản nháp" }).click();
  await page.locator(`a[href="/admin/courses/${course}"]`).click();

  const newLesson = page.getByRole("region", { name: "Thêm bài học" });
  await newLesson.locator("input[name=title]").fill("Pilot QA Lesson");
  await newLesson.locator("input[name=slug]").fill("gioi-thieu");
  await newLesson
    .locator("textarea[name=bodyMarkdown]")
    .fill("# Pilot QA Markdown");
  await newLesson.getByRole("button", { name: "Thêm bản nháp" }).click();
  await page.getByRole("link", { name: /Pilot QA Lesson/ }).click();
  await page.getByRole("button", { name: "Xuất bản bài học" }).click();
  await expect(
    page.getByRole("button", { name: "Thu hồi bài học" }),
  ).toBeVisible();

  await page.goto(`/admin/courses/${course}`);
  const guest = await browser.newContext();
  try {
    expect(
      (await guest.request.get(`/api/v1/courses/${course}`)).status(),
    ).toBe(404);
    await page.getByRole("button", { name: "Xuất bản khóa học" }).click();
    await expect(
      page.getByRole("button", { name: "Thu hồi khóa học" }),
    ).toBeVisible();
    const guestPage = await guest.newPage();
    await guestPage.goto(`/courses/${course}/lessons/gioi-thieu`);
    await expect(
      guestPage.getByRole("heading", { name: "Pilot QA Markdown" }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Thu hồi khóa học" }).click();
    await expect(
      page.getByRole("button", { name: "Xuất bản khóa học" }),
    ).toBeVisible();
    expect(
      (await guest.request.get(`/api/v1/courses/${course}`)).status(),
    ).toBe(404);
  } finally {
    await guest.close();
  }
});
