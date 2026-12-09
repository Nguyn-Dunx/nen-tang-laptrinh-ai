import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import {
  fillCredentials,
  pilotLesson,
  registerLearner,
  testPassword,
  writeApi,
} from "./helpers";

async function enter(page: Page, variable: string, destination: string) {
  const email = process.env[variable];
  if (!email) throw new Error("Missing E2E fixture " + variable);
  await page.goto("/login?returnTo=" + encodeURIComponent(destination));
  await fillCredentials(page, email, testPassword);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(destination + "$"));
}

test("assigned author resubmits a server draft and an admin releases only approved content", async ({
  page: admin,
  browser,
  baseURL,
}) => {
  const author = await browser.newPage({ baseURL });
  const other = await browser.newPage({ baseURL });
  const guest = await browser.newPage({ baseURL });
  const authorDraft = author.getByRole("combobox", {
    name: /^Bản nháp trên máy chủ/,
  });
  const slug = "editorial-" + randomUUID().slice(0, 8);
  const title = "Bài biên tập " + slug;
  const publicUrl = "/api/v1/courses/python-co-ban/lessons/" + slug;
  const filterCourseSlug = "filter-course-" + randomUUID().slice(0, 8);
  const filterCourseTitle = "Khóa lọc duyệt " + filterCourseSlug;
  try {
    await Promise.all([
      enter(admin, "E2E_ADMIN_EMAIL", "/admin/courses/python-co-ban"),
      enter(author, "E2E_AUTHOR_EMAIL", "/author"),
      enter(other, "E2E_SECOND_AUTHOR_EMAIL", "/author"),
    ]);
    const [authorAccount, otherAccount] = await Promise.all(
      [author, other].map(async (page) => {
        const response = await page.request.get("/api/v1/auth/me");
        expect(response.ok()).toBeTruthy();
        return (await response.json()) as { id: number; email: string };
      }),
    );

    const filterCourse = await writeApi(admin.request, "/admin/courses", {
      slug: filterCourseSlug,
      title: filterCourseTitle,
      summary: "Khóa học dùng để kiểm tra bộ lọc hàng đợi duyệt.",
    });
    expect(filterCourse.status()).toBe(201);

    await author.goto("/account");
    await expect(
      author.getByRole("heading", { name: "Tài khoản của bạn", exact: true }),
    ).toBeVisible();
    await expect(
      author
        .locator("dl > div")
        .filter({ has: author.getByText("ID tài khoản", { exact: true }) })
        .getByText("#" + authorAccount.id, { exact: true }),
    ).toBeVisible();

    const authorSearchResponse = admin.waitForResponse((response) => {
      if (response.request().method() !== "GET") return false;
      const url = new URL(response.url());
      return (
        url.pathname === "/api/v1/admin/authors" &&
        url.searchParams.get("query") === authorAccount.email
      );
    });
    await admin.getByLabel("Tìm tác giả theo email").fill(authorAccount.email);
    expect((await authorSearchResponse).status()).toBe(200);
    await expect(
      admin.getByRole("button", { name: "Phân công " + authorAccount.email }),
    ).toBeVisible();
    await expect(
      admin.getByRole("button", { name: "Phân công " + otherAccount.email }),
    ).toHaveCount(0);
    await admin
      .getByRole("button", { name: "Phân công " + authorAccount.email })
      .click();
    await expect(
      admin.getByText(authorAccount.email + " · #" + authorAccount.id),
    ).toBeVisible();
    await expect(
      admin
        .locator("li")
        .filter({ hasText: authorAccount.email })
        .filter({ hasText: "ID #" + authorAccount.id })
        .getByText("Đã phân công", { exact: true }),
    ).toBeVisible();

    await admin
      .getByLabel("ID tài khoản tác giả")
      .fill(String(otherAccount.id));
    await admin.getByRole("button", { name: "Phân công tác giả" }).click();
    await expect(
      admin.getByText(otherAccount.email + " · #" + otherAccount.id),
    ).toBeVisible();

    await author.goto("/author");
    await author.getByLabel("Khóa biên soạn").selectOption({ index: 1 });
    await authorDraft.selectOption("new");
    await author
      .getByLabel("Tiêu đề bản nháp trên máy chủ")
      .fill("Điều kiện rẽ nhánh đầu tiên");
    await expect(author.getByLabel("Đường dẫn bài mới")).toHaveValue(
      "dieu-kien-re-nhanh-dau-tien",
    );
    await author.getByLabel("Đường dẫn bài mới").fill(slug);
    await author.getByLabel("Tiêu đề bản nháp trên máy chủ").fill(title);
    await expect(author.getByLabel("Đường dẫn bài mới")).toHaveValue(slug);
    await author
      .getByLabel("Markdown trên máy chủ")
      .fill("## Mục tiêu\n\nNội dung ban đầu.");
    await author
      .getByRole("button", { name: "Xem trước Markdown", exact: true })
      .click();
    const serverPreview = author.getByRole("region", {
      name: "Xem trước bài học trên máy chủ",
    });
    await expect(
      serverPreview.getByRole("heading", { name: title, exact: true }),
    ).toBeVisible();
    await expect(
      serverPreview.getByRole("heading", { name: "Mục tiêu", exact: true }),
    ).toBeVisible();
    await expect(serverPreview.getByText("Nội dung ban đầu.")).toBeVisible();
    await author
      .getByRole("button", { name: "Soạn Markdown", exact: true })
      .click();
    await expect(author.getByLabel("Markdown trên máy chủ")).toHaveValue(
      "## Mục tiêu\n\nNội dung ban đầu.",
    );
    await author
      .getByRole("button", { name: "Lưu lên máy chủ", exact: true })
      .click();
    await expect(
      author.getByText("Đã lưu bản nháp trên máy chủ."),
    ).toBeVisible();
    const draftId = await authorDraft.inputValue();
    expect(Number(draftId)).toBeGreaterThan(0);
    expect(
      (
        await other.request.get("/api/v1/author/lesson-drafts/" + draftId)
      ).status(),
    ).toBe(404);
    expect((await guest.request.get(publicUrl)).status()).toBe(404);
    await author.reload();
    await author.getByLabel("Khóa biên soạn").selectOption({ index: 1 });
    await authorDraft.selectOption(draftId);
    await expect(author.getByLabel("Markdown trên máy chủ")).toHaveValue(
      /Nội dung ban đầu/,
    );
    await author.setViewportSize({ width: 390, height: 844 });
    expect(
      await author.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
    if (process.env.E2E_CAPTURE_UI === "1") {
      await author.screenshot({
        path: test.info().outputPath("author-mobile.png"),
        fullPage: true,
      });
    }
    await author.getByRole("button", { name: "Gửi duyệt bài học" }).click();
    await expect(
      author.getByText("Đã gửi bản nháp cho quản trị viên duyệt."),
    ).toBeVisible();

    await admin.goto("/admin/reviews");
    const reviewItem = admin.getByRole("button", {
      name: title + " · Phiên bản 1",
    });
    await expect(reviewItem).toBeVisible();
    await expect(reviewItem).toContainText(authorAccount.email);

    const courseFilter = admin.getByRole("combobox", {
      name: "Khóa học",
      exact: true,
    });
    await courseFilter.selectOption({
      label: filterCourseTitle + " (/" + filterCourseSlug + ")",
    });
    await expect(
      admin.getByText(
        "Không có bài học nào khớp khóa học và trạng thái đã chọn.",
      ),
    ).toBeVisible();
    await expect(reviewItem).toHaveCount(0);
    await courseFilter.selectOption({
      label: "Python cơ bản (/python-co-ban)",
    });
    await expect(reviewItem).toBeVisible();
    await expect(reviewItem).toContainText(authorAccount.email);
    await admin.getByRole("button", { name: "Hiện tất cả khóa học" }).click();
    await expect(courseFilter).toHaveValue("");

    await reviewItem.click();
    const reviewDetail = admin.getByRole("region", {
      name: "Chi tiết bản gửi duyệt",
    });
    await expect(
      reviewDetail.locator("dl > div").filter({
        has: reviewDetail.getByText("Tác giả gửi duyệt", { exact: true }),
      }),
    ).toContainText(authorAccount.email);

    await admin.getByLabel("Nhận xét cho tác giả").fill("Thêm ví dụ đầu vào.");
    await admin.getByRole("button", { name: "Yêu cầu sửa bài học" }).click();
    await expect(
      admin.getByText("Thêm ví dụ đầu vào.", { exact: true }),
    ).toBeVisible();

    await author.reload();
    await author.getByLabel("Khóa biên soạn").selectOption({ index: 1 });
    await authorDraft.selectOption(draftId);
    await expect(
      author.getByText("Thêm ví dụ đầu vào.", { exact: true }),
    ).toBeVisible();
    await author
      .getByLabel("Markdown trên máy chủ")
      .fill("## Mục tiêu\n\nVí dụ đã được bổ sung.");
    await author
      .getByRole("button", { name: "Lưu lên máy chủ", exact: true })
      .click();
    await author.getByRole("button", { name: "Gửi duyệt bài học" }).click();
    await expect(
      author.getByText("Đã gửi bản nháp cho quản trị viên duyệt."),
    ).toBeVisible();
    await admin.reload();
    await admin.getByRole("button", { name: title + " · Phiên bản 2" }).click();
    await admin
      .getByRole("button", { name: "Duyệt bài học", exact: true })
      .click();
    await expect(
      admin.getByRole("button", { name: "Xuất bản bài đã duyệt" }),
    ).toBeVisible();
    expect((await guest.request.get(publicUrl)).status()).toBe(404);
    await admin.getByRole("button", { name: "Xuất bản bài đã duyệt" }).click();
    await expect(async () => {
      const result = await guest.request.get(publicUrl);
      expect(result.status()).toBe(200);
      expect((await result.json()).bodyMarkdown).toContain(
        "Ví dụ đã được bổ sung.",
      );
    }).toPass();
    await guest.goto(publicUrl.replace("/api/v1", ""));
    await expect(
      guest.getByRole("heading", { name: title, exact: true }),
    ).toBeVisible();
  } finally {
    await Promise.all([author.close(), other.close(), guest.close()]);
  }
});

test("admin publishes a saved learning path and a learner takes its placement test", async ({
  page: admin,
  browser,
  baseURL,
}) => {
  const learner = await browser.newPage({ baseURL });
  const slug = "pilot-path-" + randomUUID().slice(0, 8);
  const title = "Lộ trình " + slug;
  try {
    await enter(admin, "E2E_ADMIN_EMAIL", "/admin/roadmaps");
    await admin.getByLabel("Tên lộ trình").fill(title);
    await admin.getByLabel("Mô tả lộ trình").fill("Lộ trình cho học viên mới.");
    await admin.getByLabel("Đường dẫn lộ trình").fill(slug);
    await admin.getByRole("button", { name: "Thêm nút", exact: true }).click();
    const node = admin.getByRole("complementary", { name: "Chỉnh sửa nút" });
    await node.getByLabel("Tên nút").fill("Điều kiện đầu tiên");
    await node
      .getByLabel("Đường dẫn khóa học (tùy chọn)", { exact: true })
      .fill("python-co-ban");
    await node.getByLabel("Đường dẫn bài học trong khóa").fill("dieu-kien");
    await node.getByRole("button", { name: "Lưu thông tin" }).click();
    await admin.getByText(/Bài kiểm tra đầu vào \(0 câu\)/).click();
    await admin.getByRole("button", { name: "Thêm câu hỏi đầu vào" }).click();
    await admin
      .getByLabel("Nội dung câu hỏi 1")
      .fill("Từ khóa rẽ nhánh trong Python?");
    await admin.getByLabel("Lựa chọn 1", { exact: true }).fill("if");
    await admin.getByLabel("Lựa chọn 2", { exact: true }).fill("print");
    await admin
      .getByRole("button", { name: "Lưu lộ trình lên máy chủ" })
      .click();
    await expect(
      admin.getByText("Đã lưu lộ trình trên máy chủ.", { exact: true }),
    ).toBeVisible();
    expect(
      (await learner.request.get("/api/v1/learning-paths/" + slug)).status(),
    ).toBe(404);
    await admin.reload();
    await admin.getByLabel("Bản nháp lộ trình").selectOption({ label: title });
    admin.once("dialog", (dialog) => void dialog.accept());
    await admin.getByRole("button", { name: "Mở bản trên máy chủ" }).click();
    await expect(admin.getByText("Đã mở bản nháp trên máy chủ.")).toBeVisible();
    await admin
      .getByRole("button", { name: "Xuất bản lộ trình", exact: true })
      .click();
    await expect(
      admin.getByText("Đã xuất bản lộ trình.", { exact: true }),
    ).toBeVisible();

    await registerLearner(learner);
    await learner.goto("/roadmaps");
    await learner
      .getByLabel("Lộ trình công khai")
      .selectOption({ label: title });
    await expect(
      learner.getByRole("heading", { name: title, exact: true }),
    ).toBeVisible();
    await learner
      .getByRole("button", { name: "Làm bài kiểm tra đầu vào" })
      .click();
    await learner.getByRole("radio", { name: "if", exact: true }).check();
    await learner.getByRole("button", { name: "Nộp bài đầu vào" }).click();
    await expect(
      learner.getByText("Kết quả 100% · Đề xuất Senior"),
    ).toBeVisible();
    await learner.getByRole("button", { name: "Chọn nút bắt đầu" }).click();
    await expect(
      learner.getByRole("link", { name: "Mở bài học", exact: true }),
    ).toHaveAttribute("href", pilotLesson);
    const completed = await writeApi(
      learner.request,
      "/me/learning" + pilotLesson,
      { status: "COMPLETED" },
      "PUT",
    );
    expect(completed.status()).toBe(200);
    await learner.reload();
    await learner
      .getByLabel("Lộ trình công khai")
      .selectOption({ label: title });
    await expect(learner.getByText("Tiến độ 100%")).toBeVisible();
    await expect(
      learner.getByText("Kết quả 100% · Đề xuất Senior"),
    ).toBeVisible();
    if (process.env.E2E_CAPTURE_UI === "1") {
      await learner.screenshot({
        path: test.info().outputPath("learner-roadmap.png"),
        fullPage: true,
      });
    }
  } finally {
    await learner.close();
  }
});

test("admin releases a Python exercise with separate tests and a learner unlocks its solution by grading", async ({
  page: admin,
  browser,
  baseURL,
}) => {
  const learner = await browser.newPage({ baseURL });
  const title = "Bài luyện mới " + randomUUID().slice(0, 8);
  const answer = 'print("PASS" if int(input()) >= 5 else "RETRY")';
  try {
    await enter(
      admin,
      "E2E_ADMIN_EMAIL",
      "/admin/courses/python-co-ban/lessons/dieu-kien",
    );
    await admin.getByLabel("Bản nháp bài tập").selectOption("new");
    await admin.getByLabel("Tiêu đề bài tập").fill(title);
    await admin
      .getByLabel("Đề bài Markdown")
      .fill("In PASS nếu giá trị từ 5 trở lên, các giá trị khác in RETRY.");
    await admin.getByLabel("Lời giải riêng của tác giả").fill(answer);
    await admin.getByRole("button", { name: "Thêm test case" }).click();
    await admin.getByLabel("Đầu vào test 1", { exact: true }).fill("5");
    await admin
      .getByLabel("Đầu ra mong đợi test 1", { exact: true })
      .fill("PASS");
    await admin.getByLabel("Công khai test 1").check();
    await admin.getByRole("button", { name: "Thêm test case" }).click();
    await admin.getByLabel("Đầu vào test 2", { exact: true }).fill("4");
    await admin
      .getByLabel("Đầu ra mong đợi test 2", { exact: true })
      .fill("RETRY");
    await admin.getByRole("button", { name: "Lưu bản nháp bài tập" }).click();
    await expect(admin.getByText("Đã lưu bản nháp bài tập.")).toBeVisible();
    admin.once("dialog", (dialog) => void dialog.accept());
    await admin
      .getByRole("button", { name: "Phát hành bài tập", exact: true })
      .click();
    await expect(
      admin.getByText("Đã phát hành bài tập và bộ test."),
    ).toBeVisible();
    const href = await admin
      .getByRole("link", { name: "Mở bài tập đã phát hành" })
      .getAttribute("href");
    expect(href).toBeTruthy();
    const exerciseId = Number(href!.match(/^\/exercises\/(\d+)/)?.[1]);
    expect(exerciseId).toBeGreaterThan(0);
    const publicExercise = await learner.request.get(
      "/api/v1/exercises/" + exerciseId,
    );
    expect(publicExercise.status()).toBe(200);
    expect((await publicExercise.json()).publicTests).toEqual([
      { position: 1, stdin: "5", expectedOutput: "PASS" },
    ]);

    await registerLearner(learner, true);
    await learner.goto(href!);
    await learner.getByRole("button", { name: "Xem lời giải tác giả" }).click();
    await expect(
      learner.getByText(/Lời giải mở khi bạn đã Accepted/),
    ).toBeVisible();
    const queued = await writeApi(
      learner.request,
      "/exercises/" + exerciseId + "/submissions",
      {
        language: "python",
        source_code: answer,
      },
    );
    expect(queued.status()).toBe(202);
    const id = (await queued.json()).submission_id;
    await expect(async () => {
      const response = await learner.request.get("/api/v1/submissions/" + id);
      expect(response.status()).toBe(200);
      const result = await response.json();
      expect(result.verdict).toBe("ACCEPTED");
      expect(result.tests[1]).toMatchObject({
        public: false,
        stdin: null,
        expected_output: null,
      });
    }).toPass({ timeout: 20_000 });
    await learner.getByRole("button", { name: "Xem lời giải tác giả" }).click();
    const solution = learner.getByRole("region", { name: "Lời giải tác giả" });
    await expect(solution.locator("code")).toHaveText(answer);
  } finally {
    await learner.close();
  }
});
