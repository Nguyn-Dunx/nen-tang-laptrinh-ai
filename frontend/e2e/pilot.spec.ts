import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { registerLearner, verifyLearner } from "./helpers";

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
  const email = `learner-${randomUUID()}@example.test`;
  await fillCredentials(page, email, password);
  await page
    .getByRole("button", { name: "Tạo tài khoản", exact: true })
    .click();
  await expect(page).toHaveURL(new RegExp(`${lessonPath}$`));
  await verifyLearner(page.request, email);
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
  const accepted = history
    .getByRole("row")
    .filter({ hasText: "Bài làm chính xác" });
  await accepted.getByRole("button", { name: /Xem bài nộp/ }).click();
  const editor = page.locator(".cm-content[contenteditable=true]");
  await editor.fill("print(0)");
  await result
    .getByRole("button", { name: "Xem mã đã nộp", exact: true })
    .click();
  await expect(result.locator(".submitted-source-code")).toHaveText(solution);
  await result
    .getByRole("button", { name: "Dùng mã này", exact: true })
    .click();
  await result
    .getByRole("button", { name: "Thay mã đang soạn", exact: true })
    .click();
  await expect(editor).toHaveText(solution);
});

test("submission verification and a paused grader keep the learner's draft recoverable", async ({
  page,
}) => {
  const account = await registerLearner(page);
  await page.goto(lessonPath);
  await page.getByRole("link", { name: /Qua ngưỡng điểm/ }).click();
  const editor = page.locator(".cm-content[contenteditable=true]");
  await editor.fill(solution);
  const submit = page.getByRole("button", { name: /^Nộp bài/ });
  await submit.click();
  await expect(
    page.getByRole("link", { name: "Xác minh email để tiếp tục", exact: true }),
  ).toHaveAttribute("href", "/verify-email");
  await expect(editor).toHaveText(solution);

  await verifyLearner(page.request, account.email);
  await page.route(
    "**/api/v1/exercises/*/submissions",
    async (route) => {
      const response = await route.fetch({
        url: `http://127.0.0.1:18090${new URL(route.request().url()).pathname}`,
      });
      expect(response.status()).toBe(503);
      expect(await response.json()).toMatchObject({
        code: "GRADER_UNAVAILABLE",
      });
      await route.fulfill({ response });
    },
    { times: 1 },
  );
  await submit.click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Dịch vụ chấm bài đang bận",
  );
  await expect(editor).toHaveText(solution);
  await expect(submit).toBeEnabled();
});

test("admin publishes and reorders lessons, and withdrawal removes the guest roadmap", async ({
  page,
  browser,
}) => {
  const email = process.env.E2E_ADMIN_EMAIL;
  const adminPassword = process.env.E2E_ADMIN_PASSWORD;
  if (!email || !adminPassword)
    throw new Error("Run npm run e2e to provision the test admin");
  const course = `qa-${randomUUID().slice(0, 8)}`;
  await page.goto("/login");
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
  await newLesson.locator("input[name=slug]").fill("gioi-thieu");
  await newLesson.getByLabel("Tệp Markdown").setInputFiles({
    name: "pilot-lesson.md",
    mimeType: "text/markdown",
    buffer: Buffer.from(
      "# Pilot QA Lesson\n\n## Pilot QA Markdown\n\n```html\n<p>Ví dụ HTML trong bài</p>\n```",
    ),
  });
  await expect(newLesson.locator("input[name=title]")).toHaveValue(
    "Pilot QA Lesson",
  );
  await newLesson.getByRole("button", { name: "Xem trước Markdown" }).click();
  await expect(
    newLesson.getByRole("heading", { name: "Pilot QA Markdown" }),
  ).toBeVisible();
  await newLesson.getByRole("button", { name: "Thêm bản nháp" }).click();
  await page.getByRole("link", { name: /Pilot QA Lesson/ }).click();
  await page.getByRole("button", { name: "Xuất bản bài học" }).click();
  await expect(
    page.getByRole("button", { name: "Thu hồi bài học" }),
  ).toBeVisible();

  await page.goto(`/admin/courses/${course}`);
  await newLesson.locator("input[name=title]").fill("Pilot Practice");
  await newLesson.locator("input[name=slug]").fill("luyen-tap");
  await newLesson
    .locator("textarea[name=bodyMarkdown]")
    .fill("# Practice Markdown");
  await newLesson.getByRole("button", { name: "Thêm bản nháp" }).click();
  await page.getByRole("link", { name: /Pilot Practice/ }).click();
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
    await guestPage.getByText("Thử đoạn HTML", { exact: true }).click();
    await guestPage
      .getByRole("button", { name: "Chạy thử", exact: true })
      .click();
    await expect(
      guestPage
        .frameLocator('iframe[title="Kết quả chạy thử Web"]')
        .getByText("Ví dụ HTML trong bài", { exact: true }),
    ).toBeVisible();

    await page
      .getByRole("button", { name: "Đưa Pilot Practice lên", exact: true })
      .click();
    await expect(
      page.getByRole("button", {
        name: "Đưa Pilot QA Lesson lên",
        exact: true,
      }),
    ).toBeEnabled();
    await guestPage.goto(`/roadmaps/${course}`);
    await expect(
      guestPage
        .getByRole("region", { name: "Các bước trong lộ trình" })
        .getByRole("button"),
    ).toHaveText([/Pilot Practice/, /Pilot QA Lesson/]);

    await page.getByRole("button", { name: "Thu hồi khóa học" }).click();
    await expect(
      page.getByRole("button", { name: "Xuất bản khóa học" }),
    ).toBeVisible();
    expect(
      (await guest.request.get(`/api/v1/courses/${course}`)).status(),
    ).toBe(404);
    await guestPage.reload();
    await expect(
      guestPage.getByRole("heading", {
        name: "Nội dung chưa có sẵn",
        exact: true,
      }),
    ).toBeVisible();
  } finally {
    await guest.close();
  }
});
