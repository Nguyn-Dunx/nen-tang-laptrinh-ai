import { expect, test, type Page } from "@playwright/test";
import {
  fillCredentials,
  fixtureSql,
  pilotLesson,
  registerLearner,
  testPassword,
} from "./helpers";

async function signIn(page: Page, email: string, path: string) {
  await page.goto("/login?returnTo=" + encodeURIComponent(path));
  await fillCredentials(page, email, testPassword);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(path + "$"));
}

test.describe("assigned author", () => {
  test.beforeEach(() => {
    fixtureSql(`INSERT INTO course_author_assignment(course_id,author_id,assigned_by)
SELECT c.id,a.id,m.id FROM course c CROSS JOIN account a CROSS JOIN account m
WHERE c.slug='python-co-ban' AND a.email='author-e2e@example.test' AND m.email='admin-e2e@example.test'`);
  });
  test.afterEach(() => {
    fixtureSql(
      "DELETE FROM course_author_assignment WHERE course_id=(SELECT id FROM course WHERE slug='python-co-ban') AND author_id=(SELECT id FROM account WHERE email='author-e2e@example.test')",
    );
  });

  test("author checks both cases, admin publishes, guest sees public examples only", async ({
    page,
    browser,
    baseURL,
    request,
  }) => {
    const admin = await browser.newPage({ baseURL });
    const title = "UC13 kiểm tra điểm";
    try {
      await signIn(page, process.env.E2E_AUTHOR_EMAIL!, "/author/assessments");
      await page
        .getByRole("button", { name: "Tạo bài tập", exact: true })
        .click();
      const target = page.getByLabel("Bài học được giao");
      await target.selectOption({
        label: await target
          .locator("option")
          .filter({ hasText: "Hàm và giá trị trả về" })
          .innerText(),
      });
      await page.getByLabel("Tiêu đề bài tập").fill(title);
      await page.getByLabel("Đề bài Markdown").fill("Đọc điểm và in kết quả.");
      await page
        .getByLabel("Lời giải riêng của tác giả")
        .fill('print("PASS" if int(input()) >= 5 else "RETRY")');
      for (const [index, input, output] of [
        [1, "5", "PASS"],
        [2, "4", "RETRY"],
      ] as const) {
        await page.getByRole("button", { name: "Thêm test case" }).click();
        await page.getByLabel("Đầu vào test " + index).fill(input);
        await page.getByLabel("Đầu ra mong đợi test " + index).fill(output);
      }
      await page.getByLabel("Công khai test 1").check();
      await page.getByRole("button", { name: "Lưu bản nháp" }).click();
      const submit = page.getByRole("button", { name: "Gửi duyệt" });
      await expect(submit).toBeDisabled();
      await page.getByRole("button", { name: "Kiểm tra lời giải" }).click();
      await expect(submit).toBeEnabled({ timeout: 30000 });
      await submit.click();
      await expect(
        page.getByRole("status").filter({ hasText: "Chờ duyệt" }),
      ).toBeVisible();
      await signIn(
        admin,
        process.env.E2E_ADMIN_EMAIL!,
        "/admin/reviews/assessments",
      );
      await admin.getByRole("button", { name: new RegExp(title) }).click();
      await admin.getByRole("button", { name: "Phê duyệt" }).click();
      const path = "/api/v1/courses/python-co-ban/lessons/ham-co-ban/exercises";
      await expect(
        admin.getByRole("button", { name: "Xuất bản", exact: true }),
      ).toBeVisible();
      expect(await (await request.get(path)).text()).not.toContain(title);
      admin.once("dialog", (d) => void d.accept());
      await admin
        .getByRole("button", { name: "Xuất bản", exact: true })
        .click();
      await expect(
        admin.getByRole("status").filter({ hasText: "Đã xuất bản" }),
      ).toBeVisible();
      const exercises: { title: string; id: number }[] = await (
        await request.get(path)
      ).json();
      const published = exercises.find((x) => x.title === title);
      expect(published).toBeDefined();
      const exercise = await (
        await request.get("/api/v1/exercises/" + published!.id)
      ).json();
      expect(exercise.publicTests).toEqual([
        { position: 1, stdin: "5", expectedOutput: "PASS" },
      ]);
      expect(exercise).not.toHaveProperty("referenceSolution");
      expect(JSON.stringify(exercise)).not.toContain("RETRY");
    } finally {
      await admin.close();
    }
  });

  test("admin requests a quiz revision and a learner receives only the released version", async ({
    page,
    browser,
    baseURL,
  }) => {
    const admin = await browser.newPage({ baseURL });
    const learner = await browser.newPage({ baseURL });
    try {
      await registerLearner(learner);
      await signIn(page, process.env.E2E_AUTHOR_EMAIL!, "/author/assessments");
      await page.getByRole("button", { name: "Tạo quiz", exact: true }).click();
      const target = page.getByLabel("Bài học được giao");
      await target.selectOption({
        label: await target
          .locator("option")
          .filter({ hasText: "Hàm và giá trị trả về" })
          .innerText(),
      });
      const prompt = "Từ khóa nào trả về giá trị trong hàm?";
      await page.getByLabel("Nội dung câu 1").fill(prompt);
      await page.getByLabel("Câu 1 đáp án 1").fill("print");
      await page.getByLabel("Câu 1 đáp án 2").fill("return");
      await page.getByLabel("Câu 1 chọn đáp án 2").check();
      await page.getByLabel("Giải thích câu 1").fill("Chọn return.");
      const send = async () => {
        await page.getByRole("button", { name: "Lưu bản nháp" }).click();
        await page.getByRole("button", { name: "Gửi duyệt" }).click();
        await expect(
          page.getByRole("status").filter({ hasText: "Chờ duyệt" }),
        ).toBeVisible();
      };
      await send();
      await signIn(
        admin,
        process.env.E2E_ADMIN_EMAIL!,
        "/admin/reviews/assessments",
      );
      await admin
        .getByRole("button", { name: /Quiz.*Hàm và giá trị trả về/ })
        .click();
      await expect(
        admin.getByRole("button", { name: "Yêu cầu sửa" }),
      ).toBeDisabled();
      await admin
        .getByLabel("Nhận xét kiểm duyệt")
        .fill("Giải thích rõ vai trò của return.");
      await admin.getByRole("button", { name: "Yêu cầu sửa" }).click();
      await expect(
        admin.getByRole("status").filter({ hasText: "Cần chỉnh sửa" }),
      ).toBeVisible();
      await page.getByRole("button", { name: "Làm mới danh sách" }).click();
      const explanation = "return chuyển kết quả cho nơi gọi hàm.";
      await page.getByLabel("Giải thích câu 1").fill(explanation);
      await send();
      await admin.getByRole("button", { name: "Làm mới danh sách" }).click();
      await admin.getByRole("button", { name: "Phê duyệt" }).click();
      admin.once("dialog", (d) => void d.accept());
      await admin
        .getByRole("button", { name: "Xuất bản", exact: true })
        .click();
      await expect(
        admin.getByRole("status").filter({ hasText: "Đã xuất bản" }),
      ).toBeVisible();
      await learner.goto("/courses/python-co-ban/lessons/ham-co-ban");
      const quiz = learner.getByRole("region", { name: "Quiz cuối bài" });
      await expect(quiz).toContainText(prompt);
      await expect(quiz).not.toContainText(explanation);
      await quiz.getByRole("radio", { name: "return" }).check();
      await quiz.getByRole("button", { name: "Chấm quiz" }).click();
      await expect(quiz).toContainText("Đúng 1/1");
      await expect(quiz).toContainText(explanation);
    } finally {
      await Promise.all([admin.close(), learner.close()]);
    }
  });
});

test("lesson quiz persists feedback and preserves best score across retries", async ({
  page,
}) => {
  await registerLearner(page, true);
  await page.goto(pilotLesson);
  const quiz = page.getByRole("region", { name: "Quiz cuối bài" });
  const submit = quiz.getByRole("button", { name: "Chấm quiz" });
  const attempt = async (answers: number[]) => {
    await expect(submit).toBeDisabled();
    for (const [index, choice] of answers.entries()) {
      await quiz
        .locator("fieldset")
        .nth(index)
        .getByRole("radio")
        .nth(choice)
        .check();
    }
    await submit.click();
  };
  await attempt([1, 0, 2]);
  await expect(quiz.getByText("Đúng 3/3")).toBeVisible();
  await page.reload();
  await quiz.getByRole("button", { name: "Làm lại quiz" }).click();
  await attempt([0, 1, 0]);
  await expect(quiz.getByText("Đúng 0/3")).toBeVisible();
  await expect(quiz.getByRole("status")).toContainText(
    "Cao nhất 3/3 · Đã làm 2",
  );
});
