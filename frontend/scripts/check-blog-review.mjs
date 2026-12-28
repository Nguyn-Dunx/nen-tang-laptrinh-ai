// Browser smoke test. All client API calls are intercepted, including writes.
import { chromium, expect } from "@playwright/test";
const browser = await chromium.launch();
const errors = [];
const time = "2026-11-01T08:30:00Z";
const articles = [
  "Khi nào cần viết unit test?",
  "Đọc log để tìm lỗi nhanh hơn",
  "Vòng lặp trong Python",
  "Chi phí của một truy vấn SQL",
];
const posts = articles.map((title, i) => ({
  id: i + 1,
  slug: "blog-" + i,
  owned: i === 0,
  revision: 2,
  state: i === 3 ? "DRAFT" : "REVIEW",
  submittedAt: i === 3 ? null : time,
  article: {
    title,
    byline: i === 0 ? "Minh" : "An",
    summary:
      "Ba bước giúp bạn lần theo nguyên nhân của một lỗi trong chương trình.",
    category: "Thực hành",
    tags: ["Debug"],
    markdown:
      "## Bắt đầu từ đầu vào\n\nHãy ghi lại dữ liệu đã dùng ở lần chạy gần nhất. Sau đó, thử lại với một ví dụ nhỏ hơn.",
  },
}));
const history = new Map();
const actions = [];
async function open(role, path) {
  const page = await browser.newPage({
    baseURL: "http://127.0.0.1:" + (process.env.BLOG_TEST_PORT || 3000),
    viewport: { width: 1366, height: 900 },
  });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/api/v1/**", (route) => {
    const req = route.request(),
      path = new URL(req.url()).pathname.slice(7);
    const reply = (json) => route.fulfill({ json });
    if (path === "/auth/me")
      return reply({
        id: 1,
        email: "demo@example.test",
        emailVerified: true,
        role,
      });
    if (path === "/auth/csrf")
      return reply({ headerName: "X-CSRF-TOKEN", token: "test" });
    if (path === "/admin/blog/pending-count")
      return reply(posts.filter((p) => p.state === "REVIEW").length);
    if (path === "/author/blog")
      return reply(role === "ADMIN" ? posts : posts.filter((p) => p.owned));
    if (path.endsWith("/history"))
      return reply(history.get(+path.split("/")[3]) ?? []);
    if (path.endsWith("/decision")) {
      const post = posts.find((p) => p.id === +path.split("/")[3]);
      const data = req.postDataJSON();
      actions.push([post.id, data.approve, data.revision, data.reason]);
      if (data.revision !== post.revision)
        return route.fulfill({
          status: 409,
          json: { code: "BLOG_VERSION_CONFLICT" },
        });
      history.set(post.id, [
        {
          revision: post.revision,
          article: post.article,
          reviewerId: 7,
          reviewedAt: time,
          submittedAt: time,
          reason: data.reason || null,
        },
      ]);
      Object.assign(post, {
        revision: post.revision + 1,
        state: data.approve ? "PUBLISHED" : "DRAFT",
        reason: data.reason || null,
        submittedAt: null,
      });
      return reply(post);
    }
    if (req.method() !== "GET") errors.push(path);
    return reply({ items: [], totalElements: 0, size: 20, page: 0 });
  });
  await page.goto(path);
  return page;
}
async function layout(page, label) {
  await page.evaluate(() => document.fonts.ready);
  for (const width of [1366, 1024, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await expect
      .poll(
        () =>
          page.evaluate(
            () => document.documentElement.scrollWidth - innerWidth,
          ),
        { message: label + " " + width },
      )
      .toBeLessThanOrEqual(0);
    if (process.env.BLOG_SHOTS)
      await page.screenshot({ path: "../.local/" + label + width + ".png" });
  }
  await page.setViewportSize({ width: 1366, height: 900 });
}
try {
  const page = await open("ADMIN", "/admin/reviews");
  const approve = page.getByRole("button", { name: "Duyệt và xuất bản" });
  const row = (i) =>
    page.getByRole("button", { name: new RegExp(articles[i]) });
  const count = page.locator(".blog-count");
  await expect(count).toContainText("3");
  await count.click();
  const tab = page.getByRole("tab", { name: "Blog" });
  await expect(tab).toHaveAttribute("aria-selected", "true");
  await tab.press("ArrowLeft");
  await expect(page.getByRole("tab", { name: "Bài học" })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  const search = page.getByRole("searchbox", { name: "Tìm bài Blog" });
  await search.fill("đọc LOG");
  await expect(row(0)).toHaveCount(0);
  await expect(row(1)).toBeVisible();
  await search.clear();
  await row(0).click();
  await expect(page.getByText(/Cần một quản trị viên khác/)).toBeVisible();
  await expect(approve).toHaveCount(0);
  await row(1).click();
  await expect(approve).toBeEnabled();
  await layout(page, "blog-admin");
  const reject = page.getByRole("button", { name: "Trả bài", exact: true });
  await expect(reject).toBeDisabled();
  await page.getByLabel("Lý do trả bài").fill("Bổ sung ví dụ");
  await reject.click();
  await expect(count).toContainText("2");
  await expect(page.getByText(/Quản trị viên #7/)).toBeVisible();
  const filter = page.getByLabel("Trạng thái bài viết");
  await filter.selectOption("RETURNED");
  await expect(row(1)).toBeVisible();
  await expect(row(3)).toHaveCount(0);
  await filter.selectOption("DRAFT");
  await expect(row(3)).toBeVisible();
  await expect(row(1)).toHaveCount(0);
  await filter.selectOption("REVIEW");
  const concurrent = await open("ADMIN", "/admin/reviews?tab=blog");
  await concurrent
    .getByRole("button", { name: new RegExp(articles[2]) })
    .click();
  await row(2).click();
  await approve.click();
  await expect(count).toContainText("1");
  await expect(
    page.getByRole("link", { name: "Xem bài đã xuất bản" }),
  ).toBeVisible();
  await concurrent.getByRole("button", { name: "Duyệt và xuất bản" }).click();
  await expect(
    concurrent.getByRole("button", { name: "Mở bản mới" }),
  ).toBeVisible();
  await expect(
    concurrent.getByRole("button", { name: "Duyệt và xuất bản" }),
  ).toHaveCount(0);
  await concurrent.getByRole("button", { name: "Mở bản mới" }).click();
  await expect(
    concurrent.getByRole("link", { name: "Xem bài đã xuất bản" }),
  ).toBeVisible();
  await filter.selectOption("PUBLISHED");
  await expect(row(2)).toBeVisible();
  await filter.selectOption("REVIEW");
  await row(0).click();
  await expect(approve).toHaveCount(0);
  expect(actions).toEqual([
    [2, false, 2, "Bổ sung ví dụ"],
    [3, true, 2, ""],
    [3, true, 2, ""],
  ]);
  const author = await open("AUTHOR", "/blog/editor");
  await author.getByRole("button", { name: new RegExp(articles[0]) }).click();
  await expect(author.getByText(/đang chờ quản trị viên/)).toBeVisible();
  await expect(author.getByText("Duyệt và xuất bản")).toHaveCount(0);
  await layout(author, "blog-author");
  await author.goto("/author");
  await expect(author.locator(".header-role")).toHaveText("Tác giả");
  await layout(author, "studio-author");
  const learner = await open("LEARNER", "/blog/editor");
  await expect(learner.getByText(/Cần tài khoản tác giả/)).toBeVisible();
  await expect(learner.getByText("Gửi duyệt")).toHaveCount(0);
  await layout(learner, "blog-learner");
  expect(errors).toEqual([]);
  console.log("Blog review browser checks passed");
} finally {
  await browser.close();
}
