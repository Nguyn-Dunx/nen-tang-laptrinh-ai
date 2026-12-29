import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import {
  verifyLearner,
  fillCredentials,
  fixtureSql,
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
        has: admin.getByText("Tác giả gửi duyệt", { exact: true }),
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
    await enter(admin, "E2E_ADMIN_EMAIL", "/admin/roadmaps/practice");
    await admin.getByLabel("Tên lộ trình").fill(title);
    await admin.getByLabel("Mô tả lộ trình").fill("Lộ trình cho học viên mới.");
    await admin.getByLabel("Đường dẫn lộ trình").fill(slug);
    await admin.getByRole("button", { name: "Thêm nút", exact: true }).click();
    const node = admin.getByRole("complementary", { name: "Chỉnh sửa nút" });
    await node.getByLabel("Tên nút").fill("Điều kiện đầu tiên");
    await node
      .getByLabel("Thời lượng dự kiến (phút)", { exact: true })
      .fill("25");
    await node
      .getByRole("combobox", { name: "Loại tài nguyên", exact: true })
      .selectOption("LESSON");
    await node
      .getByRole("combobox", { name: "Khóa học", exact: true })
      .selectOption("python-co-ban");
    await node
      .getByRole("combobox", { name: "Bài học", exact: true })
      .selectOption("dieu-kien");
    await node.getByRole("button", { name: "Lưu thông tin" }).click();
    await expect(
      admin
        .getByRole("region", { name: "Sơ đồ lộ trình" })
        .getByText("25 phút", { exact: true }),
    ).toBeVisible();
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
    await learner.goto("/roadmaps?view=skills");
    await learner
      .getByLabel("Lộ trình công khai")
      .selectOption({ label: title });
    await expect(
      learner.getByRole("heading", { name: title, exact: true }),
    ).toBeVisible();
    await expect(
      learner
        .getByRole("region", { name: "Sơ đồ lộ trình" })
        .getByText("25 phút", { exact: true }),
    ).toBeVisible();
    await expect(
      learner
        .getByRole("complementary", { name: "Năng lực được chọn" })
        .getByText("Thời lượng dự kiến: 25 phút", { exact: true }),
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
    await learner.getByRole("button", { name: "Bỏ qua", exact: true }).click();
    await expect(learner.getByText(/Đã bỏ qua ·/)).toBeVisible();
    await learner.reload();
    await expect(learner.getByText(/Đã bỏ qua ·/)).toBeVisible();
    await learner.getByRole("button", { name: "Học tiếp từ đây" }).click();
    await expect(
      learner.getByText("Đang học", { exact: true }).first(),
    ).toBeVisible();
    const resume = await learner.request.get(
      "/api/v1/me/learning-paths/resume",
    );
    expect((await resume.json())[0].slug).toBe(slug);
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

test("admin attaches an exercise node without numeric IDs, sees early unpublished warnings, and publishes after fixing", async ({
  page: admin,
  browser,
  baseURL,
}) => {
  const guest = await browser.newPage({ baseURL });
  const slug = "phase1-path-" + randomUUID().slice(0, 8);
  const title = "Lộ trình " + slug;
  const draftCourseSlug = "draft-course-" + randomUUID().slice(0, 8);
  const draftCourseTitle = "Khóa nháp " + draftCourseSlug;
  const draftLessonSlug = "bai-nhap-" + randomUUID().slice(0, 8);
  const draftLessonTitle = "Bài nháp " + draftLessonSlug;
  try {
    await enter(admin, "E2E_ADMIN_EMAIL", "/admin/courses");
    const createdCourse = await writeApi(admin.request, "/admin/courses", {
      slug: draftCourseSlug,
      title: draftCourseTitle,
      summary: "Khóa học nháp kiểm tra cảnh báo sớm trên lộ trình.",
    });
    expect(createdCourse.status()).toBe(201);
    const createdLesson = await writeApi(
      admin.request,
      `/admin/courses/${draftCourseSlug}/lessons`,
      {
        slug: draftLessonSlug,
        title: draftLessonTitle,
        bodyMarkdown: "# Bài nháp\n\nNội dung chưa xuất bản.",
      },
    );
    expect(createdLesson.status()).toBe(201);

    await admin.goto("/admin/roadmaps/practice");
    await admin.getByLabel("Tên lộ trình").fill(title);
    await admin
      .getByLabel("Mô tả lộ trình")
      .fill("Lộ trình có bài tập Python và kiểm tra tài nguyên nháp.");
    await admin.getByLabel("Đường dẫn lộ trình").fill(slug);

    const graph = admin.getByRole("region", { name: "Sơ đồ lộ trình" });
    const node = admin.getByRole("complementary", { name: "Chỉnh sửa nút" });

    await admin.getByRole("button", { name: "Thêm nút", exact: true }).click();
    await node.getByLabel("Tên nút").fill("Luyện tập ngưỡng điểm");
    await node
      .getByLabel("Thời lượng dự kiến (phút)", { exact: true })
      .fill("15");
    await node
      .getByRole("combobox", { name: "Loại tài nguyên", exact: true })
      .selectOption("EXERCISE");
    const exerciseSelect = node.getByRole("combobox", {
      name: "Bài tập Python",
      exact: true,
    });
    await expect(exerciseSelect).toBeVisible();
    await node
      .getByRole("combobox", { name: "Khóa học", exact: true })
      .selectOption("python-co-ban");
    await node
      .getByRole("combobox", { name: "Bài học", exact: true })
      .selectOption("dieu-kien");
    const exerciseOption = exerciseSelect.locator("option", {
      hasText: /^Qua ngưỡng điểm · /,
    });
    await expect(exerciseOption).toHaveCount(1);
    const exerciseLabel = await exerciseOption.textContent();
    await exerciseSelect.selectOption({ label: exerciseLabel! });
    await expect(
      node.getByText("/python-co-ban/dieu-kien · Qua ngưỡng điểm"),
    ).toBeVisible();
    await expect(node.getByText("Đã xuất bản", { exact: true })).toBeVisible();
    await expect(
      node.getByText(/đang ở trạng thái Bản nháp|chưa xuất bản/),
    ).toHaveCount(0);
    await node.getByRole("button", { name: "Lưu thông tin" }).click();

    const exerciseCard = graph
      .locator("[data-roadmap-node]")
      .filter({ hasText: "Luyện tập ngưỡng điểm" });
    await expect(
      exerciseCard.getByText("15 phút", { exact: true }),
    ).toBeVisible();
    await expect(
      exerciseCard.getByText("Chưa xuất bản", { exact: true }),
    ).toHaveCount(0);

    await admin.getByRole("button", { name: "Thêm nút", exact: true }).click();
    await node.getByLabel("Tên nút").fill("Bài học chưa xuất bản");
    await node
      .getByRole("combobox", { name: "Loại tài nguyên", exact: true })
      .selectOption("LESSON");
    await node
      .getByRole("combobox", { name: "Khóa học", exact: true })
      .selectOption(draftCourseSlug);
    await node
      .getByRole("combobox", { name: "Bài học", exact: true })
      .selectOption(draftLessonSlug);
    await expect(node.getByText(/đang ở trạng thái Bản nháp/)).toBeVisible();
    await node.getByRole("button", { name: "Lưu thông tin" }).click();

    const draftCard = graph
      .locator("[data-roadmap-node]")
      .filter({ hasText: "Bài học chưa xuất bản" });
    const draftNodeId = await draftCard.getAttribute("data-roadmap-node");
    expect(draftNodeId).toBeTruthy();
    await expect(draftCard).toHaveAttribute("data-unavailable", "true");
    await expect(
      draftCard.getByText("Chưa xuất bản", { exact: true }),
    ).toBeVisible();

    const saveWithWarning = admin.waitForResponse((response) => {
      if (response.request().method() !== "PUT") return false;
      return new URL(response.url()).pathname.endsWith("/draft");
    });
    await admin
      .getByRole("button", { name: "Lưu lộ trình lên máy chủ" })
      .click();
    const warningSaveResponse = await saveWithWarning;
    expect(warningSaveResponse.status()).toBe(200);
    const warningDraftBody = (await warningSaveResponse.json()) as {
      unavailableNodeIds: string[];
    };
    expect(warningDraftBody.unavailableNodeIds).toEqual([draftNodeId]);
    await expect(
      admin.getByText("Đã lưu lộ trình trên máy chủ.", { exact: true }),
    ).toBeVisible();
    await expect(
      draftCard.getByText("Chưa xuất bản", { exact: true }),
    ).toBeVisible();

    const blockedPublish = admin.waitForResponse((response) => {
      if (response.request().method() !== "POST") return false;
      return new URL(response.url()).pathname.endsWith("/publication");
    });
    await admin
      .getByRole("button", { name: "Xuất bản lộ trình", exact: true })
      .click();
    expect((await blockedPublish).status()).toBe(409);
    await expect(
      admin.getByRole("alert").filter({
        hasText: "tài nguyên chưa xuất bản hoặc không còn khả dụng",
      }),
    ).toBeVisible();

    await admin.reload();
    await admin.getByLabel("Bản nháp lộ trình").selectOption({ label: title });
    admin.once("dialog", (dialog) => void dialog.accept());
    await admin.getByRole("button", { name: "Mở bản trên máy chủ" }).click();
    await expect(admin.getByText("Đã mở bản nháp trên máy chủ.")).toBeVisible();
    await expect(
      graph
        .locator("[data-roadmap-node]")
        .filter({ hasText: "Bài học chưa xuất bản" })
        .getByText("Chưa xuất bản", { exact: true }),
    ).toBeVisible();

    await graph
      .getByRole("button", { name: "Luyện tập ngưỡng điểm", exact: true })
      .click();
    await expect(
      node.getByRole("combobox", { name: "Loại tài nguyên", exact: true }),
    ).toHaveValue("EXERCISE");
    await expect(
      node.getByRole("combobox", { name: "Khóa học", exact: true }),
    ).toHaveValue("python-co-ban");
    await expect(
      node.getByRole("combobox", { name: "Bài học", exact: true }),
    ).toHaveValue("dieu-kien");
    await expect(
      node.getByText("/python-co-ban/dieu-kien · Qua ngưỡng điểm"),
    ).toBeVisible();

    await graph
      .getByRole("button", { name: "Bài học chưa xuất bản", exact: true })
      .click();
    await node
      .getByRole("combobox", { name: "Khóa học", exact: true })
      .selectOption("python-co-ban");
    await node
      .getByRole("combobox", { name: "Bài học", exact: true })
      .selectOption("bien-va-gia-tri");
    await node.getByLabel("Tên nút").fill("Biến và giá trị cơ bản");
    await node.getByRole("button", { name: "Lưu thông tin" }).click();
    await expect(graph.getByText("Chưa xuất bản", { exact: true })).toHaveCount(
      0,
    );

    const cleanSave = admin.waitForResponse((response) => {
      if (response.request().method() !== "PUT") return false;
      return new URL(response.url()).pathname.endsWith("/draft");
    });
    await admin
      .getByRole("button", { name: "Lưu lộ trình lên máy chủ" })
      .click();
    const cleanSaveResponse = await cleanSave;
    expect(cleanSaveResponse.status()).toBe(200);
    expect(
      ((await cleanSaveResponse.json()) as { unavailableNodeIds: string[] })
        .unavailableNodeIds,
    ).toEqual([]);
    await admin
      .getByRole("button", { name: "Xuất bản lộ trình", exact: true })
      .click();
    await expect(
      admin.getByText("Đã xuất bản lộ trình.", { exact: true }),
    ).toBeVisible();

    await guest.goto("/roadmaps?view=skills");
    await guest.getByLabel("Lộ trình công khai").selectOption({ label: title });
    const guestGraph = guest.getByRole("region", { name: "Sơ đồ lộ trình" });
    await guestGraph
      .getByRole("button", { name: "Luyện tập ngưỡng điểm", exact: true })
      .click();
    const details = guest.getByRole("complementary", {
      name: "Năng lực được chọn",
    });
    await expect(
      details.getByText("Thời lượng dự kiến: 15 phút", { exact: true }),
    ).toBeVisible();
    await expect(
      details.getByRole("link", { name: "Mở bài tập", exact: true }),
    ).toHaveAttribute("href", /^\/exercises\/\d+$/);
  } finally {
    await guest.close();
  }
});

test("admin manages user roles on /admin/users, cannot demote self, and revokes promoted learner's old session", async ({
  page: admin,
  browser,
  baseURL,
}) => {
  const learnerContext = await browser.newContext({ baseURL });
  const learner = await learnerContext.newPage();
  const learnerEmail = `e2e-role-${randomUUID().slice(0, 8)}@example.test`;
  try {
    await learner.goto("/register");
    await fillCredentials(learner, learnerEmail, testPassword);
    await learner
      .getByRole("button", { name: "Tạo tài khoản", exact: true })
      .click();
    await expect(learner).toHaveURL(/\/dashboard$/);
    await expect(
      learner.getByRole("banner").getByText("Học viên", { exact: true }),
    ).toBeVisible();

    await enter(admin, "E2E_ADMIN_EMAIL", "/admin/courses");
    const adminMe = await admin.request.get("/api/v1/auth/me");
    expect(adminMe.status()).toBe(200);
    const adminAccount = (await adminMe.json()) as {
      id: number;
      email: string;
    };

    await admin
      .getByRole("navigation", { name: "Điều hướng quản trị" })
      .getByRole("link", { name: "Người dùng", exact: true })
      .click();
    await expect(admin).toHaveURL(/\/admin\/users$/);
    await expect(
      admin.getByRole("heading", {
        name: "Người dùng & Phân quyền",
        exact: true,
      }),
    ).toBeVisible();

    const searchInput = admin.getByLabel("Tìm theo email", { exact: true });
    const selfSearch = admin.waitForResponse((response) => {
      if (response.request().method() !== "GET") return false;
      const url = new URL(response.url());
      return (
        url.pathname === "/api/v1/admin/users" &&
        url.searchParams.get("query") === adminAccount.email
      );
    });
    await searchInput.fill(adminAccount.email);
    expect((await selfSearch).status()).toBe(200);

    const adminRow = admin
      .locator("li")
      .filter({ hasText: adminAccount.email });
    await expect(adminRow).toBeVisible();
    await expect(adminRow.getByText("Bạn", { exact: true })).toBeVisible();
    const selfRoleSelect = adminRow.getByRole("combobox", {
      name: "Vai trò của " + adminAccount.email,
      exact: true,
    });
    await expect(selfRoleSelect).toBeDisabled();
    await expect(selfRoleSelect).toHaveValue("ADMIN");
    await expect(
      adminRow.getByText("Bạn không thể tự thay đổi vai trò của chính mình", {
        exact: true,
      }),
    ).toBeVisible();

    const learnerSearch = admin.waitForResponse((response) => {
      if (response.request().method() !== "GET") return false;
      const url = new URL(response.url());
      return (
        url.pathname === "/api/v1/admin/users" &&
        url.searchParams.get("query") === learnerEmail
      );
    });
    await searchInput.fill(learnerEmail);
    expect((await learnerSearch).status()).toBe(200);

    const learnerRow = admin.locator("li").filter({ hasText: learnerEmail });
    await expect(learnerRow).toBeVisible();
    await expect(
      learnerRow.locator("span").filter({ hasText: /^Học viên$/ }),
    ).toBeVisible();
    const learnerRoleSelect = learnerRow.getByRole("combobox", {
      name: "Vai trò của " + learnerEmail,
      exact: true,
    });
    await expect(learnerRoleSelect).toHaveValue("LEARNER");
    await learnerRoleSelect.selectOption("AUTHOR");

    const confirmRegion = learnerRow.getByRole("region", {
      name: "Xác nhận đổi vai trò cho " + learnerEmail,
    });
    await expect(confirmRegion).toBeVisible();
    await expect(confirmRegion).toContainText(
      "kết thúc tất cả phiên đăng nhập hiện tại",
    );
    await confirmRegion
      .getByRole("button", { name: "Xác nhận đổi vai trò", exact: true })
      .click();
    await expect(
      admin.getByRole("status").filter({
        hasText: `Đã cập nhật vai trò của ${learnerEmail} thành Tác giả`,
      }),
    ).toBeVisible();
    await expect(learnerRoleSelect).toHaveValue("AUTHOR");

    expect((await learner.request.get("/api/v1/auth/me")).status()).toBe(401);
    await learner.reload();
    await expect(
      learner.getByRole("heading", {
        name: "Góc học tập của bạn",
        exact: true,
      }),
    ).toBeVisible();

    await learner.goto("/login");
    await fillCredentials(learner, learnerEmail, testPassword);
    await learner
      .getByRole("button", { name: "Đăng nhập", exact: true })
      .click();
    await expect(learner).toHaveURL(/\/author$/);
    await expect(
      learner.getByRole("heading", { name: "Bàn biên soạn", exact: true }),
    ).toBeVisible();
    await expect(
      learner.getByRole("banner").getByText("Tác giả", { exact: true }),
    ).toBeVisible();
    const promotedMe = await learner.request.get("/api/v1/auth/me");
    expect(promotedMe.status()).toBe(200);
    expect((await promotedMe.json()).role).toBe("AUTHOR");
  } finally {
    await learnerContext.close();
  }
});

test("admin configures NVIDIA NIM & Sandbox limits via /admin/settings and views live metrics on /admin/analytics", async ({
  page: admin,
}) => {
  await enter(admin, "E2E_ADMIN_EMAIL", "/admin/settings");
  try {
    await expect(
      admin.getByRole("heading", { name: "Cấu hình hệ thống", exact: true }),
    ).toBeVisible();

    await admin
      .getByRole("button", { name: "NVIDIA NIM", exact: true })
      .click();
    await expect(admin.getByLabel("API Base URL")).toHaveValue(
      "https://integrate.api.nvidia.com/v1",
    );
    await expect(admin.getByLabel("Model ID / Deployment Name")).toHaveValue(
      "nvidia/nemotron-3-ultra-550b-a55b",
    );

    await admin.getByLabel("Bật Gia sư AI cho học viên").setChecked(true);
    await admin.getByLabel(/API Key mới/).fill("nvapi-e2e-integration-9988");
    await admin
      .getByRole("button", { name: "Lưu cấu hình AI Tutor", exact: true })
      .click();
    await expect(
      admin.getByRole("status").filter({ hasText: "Đã lưu cấu hình AI Tutor" }),
    ).toBeVisible();

    await admin.reload();
    await expect(
      admin.getByText(/API Key: Lưu trong DB \(nvapi-••••9988\)/),
    ).toBeVisible();

    await expect(admin.getByText("API key đã được mã hóa.")).toBeVisible();
    const save = admin.getByRole("button", { name: "Lưu cấu hình AI Tutor" });
    const probe = admin.getByRole("button", { name: "Kiểm tra kết nối" });
    const key = admin.getByLabel(/API Key mới/);
    await key.fill("temporary-input");
    await admin
      .getByRole("button", { name: "Z.ai (Standard API)", exact: true })
      .click();
    await expect(key).toHaveValue("");
    await expect(probe).toBeDisabled();
    await expect(save).toBeDisabled();
    await admin
      .getByLabel("API Base URL")
      .fill("https://integrate.api.nvidia.com/v1");
    await expect(probe).toBeEnabled();
    await admin.getByLabel(/Xóa key trong DB/).check();
    await expect(probe).toBeDisabled();
    admin.once("dialog", (dialog) => dialog.dismiss());
    await save.click();
    await admin.reload();
    await expect(admin.getByText("API key đã được mã hóa.")).toBeVisible();
    await admin.getByLabel(/Xóa key trong DB/).check();
    admin.once("dialog", (dialog) => dialog.accept());
    await save.click();
    await expect(admin.getByText(/API Key: Chưa cấu hình/)).toBeVisible();

    await admin
      .getByRole("tab", { name: "Giới hạn Sandbox Runner", exact: true })
      .click();
    const timeLimitInput = admin.locator("#sandbox-time_limit_ms");
    await expect(timeLimitInput).toHaveValue("2000");
    await timeLimitInput.fill("2400");
    await admin
      .getByRole("button", { name: "Lưu giới hạn Sandbox", exact: true })
      .click();
    await expect(
      admin
        .getByRole("status")
        .filter({ hasText: "Đã cập nhật giới hạn Sandbox" }),
    ).toBeVisible();

    await admin
      .getByRole("navigation", { name: "Điều hướng quản trị" })
      .getByRole("link", { name: "Thống kê", exact: true })
      .click();
    await expect(admin).toHaveURL(/\/admin\/analytics$/);
    await expect(
      admin.getByRole("heading", { name: "Thống kê vận hành", exact: true }),
    ).toBeVisible();
    await expect(
      admin.getByRole("heading", {
        name: "Chất lượng & Phản hồi Gia sư AI",
        exact: true,
      }),
    ).toBeVisible();
    await admin.getByRole("button", { name: "7 ngày", exact: true }).click();
    await expect(
      admin.getByText(/Học viên hoạt động \(7 ngày\)/),
    ).toBeVisible();
  } finally {
    fixtureSql(
      "UPDATE tutor_config SET enabled = NULL, provider = NULL, api_base_url = NULL, model = NULL, api_key = NULL, system_prompt = NULL, max_per_minute = NULL, max_per_user_day = NULL, max_total_per_day = NULL, max_output_tokens = NULL, request_timeout_seconds = NULL, tier2_threshold = NULL, tier3_threshold = NULL, solution_unlock_threshold = NULL, updated_by = NULL WHERE id = 1; UPDATE sandbox_limit_config SET value_int = 2000 WHERE key = 'time_limit_ms';",
    );
  }
});

test("Blog editorial workflow keeps drafts private and publishes a searchable article", async ({
  page: author,
  browser,
  baseURL,
}) => {
  const admin = await browser.newPage({ baseURL });
  const guest = await browser.newPage({ baseURL });
  const slug = "editorial-" + randomUUID().slice(0, 8);
  const title = "Nhật ký " + slug;
  try {
    for (const [page, role] of [
      [author, "AUTHOR"],
      [admin, "ADMIN"],
    ] as const) {
      const login = await writeApi(page.request, "/auth/login", {
        email: process.env["E2E_" + role + "_EMAIL"],
        password: testPassword,
      });
      expect(login.ok()).toBeTruthy();
      const me = await (await page.request.get("/api/v1/auth/me")).json();
      if (!me.emailVerified) await verifyLearner(page.request, me.email);
    }
    await author.goto("/blog/editor");
    for (const [name, value] of [
      ["Đường dẫn", slug],
      ["Tiêu đề", title],
      ["Bút danh công khai", "Tác giả"],
      ["Chuyên mục", "Python"],
      ["Thẻ (tối đa", "Python, Debug"],
      ["Mô tả SEO", "Thử điều kiện"],
      [
        "Nội dung Markdown",
        "## Cùng kiểm tra\n\nĐiều kiện biên\n\n## Bài tập\n\nThử thêm một giá trị",
      ],
    ]) {
      await author.getByLabel(name).fill(value);
    }
    await author.getByRole("button", { name: "Lưu nháp" }).click();
    await expect(author.getByText(/Đã cập nhật · Nháp/)).toBeVisible();
    await author.getByRole("button", { name: "Gửi duyệt" }).click();
    await expect(author.getByText(/Đã cập nhật · Chờ duyệt/)).toBeVisible();
    expect((await guest.request.get("/api/v1/blog/" + slug)).status()).toBe(
      404,
    );
    await admin.goto("/blog/editor");
    await admin.getByRole("button", { name: new RegExp(slug) }).click();
    await admin.getByRole("button", { name: "Duyệt và xuất bản" }).click();
    await expect(admin.getByText(/Đã cập nhật · Đã xuất bản/)).toBeVisible();
    await guest.goto("/blog");
    await guest.getByLabel("Tìm bài viết").fill(slug);
    await guest.getByRole("link", { name: new RegExp(slug) }).click();
    await expect(
      guest.getByRole("heading", { name: "Cùng kiểm tra" }),
    ).toBeVisible();
    await expect(guest).toHaveTitle(new RegExp(slug));
    await guest.setViewportSize({ width: 1440, height: 900 });
    const toc = guest.getByRole("navigation", { name: "Mục lục bài viết" });
    await toc.getByRole("link", { name: "Bài tập" }).click();
    await expect(guest).toHaveURL(/#muc-2$/);
    for (const width of [390, 1024, 1366, 1920]) {
      await guest.setViewportSize({ width, height: 840 });
      await expect
        .poll(() => guest.evaluate(() => document.documentElement.scrollWidth))
        .toBe(width);
    }
  } finally {
    await admin.close();
    await guest.close();
  }
});
