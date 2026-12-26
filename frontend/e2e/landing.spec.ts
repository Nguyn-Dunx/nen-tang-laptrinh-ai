import { expect, test } from "@playwright/test";

test("guest tries a complete CSS challenge, resets and opens the FAQ", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Thử viết code" }).click();
  await expect(page).toHaveURL(/#thu-code$/);
  const lab = page.getByRole("region", { name: "Thử viết CSS" });
  await expect(lab).toBeInViewport();
  const status = lab.getByRole("status");
  await lab.getByRole("button", { name: "Màu tím" }).click();
  await expect(status).toContainText("1/3");
  await lab.getByLabel("Độ bo góc").fill("50");
  await expect(status).toContainText("2/3");
  await lab.getByLabel("Góc xoay").fill("15");
  await expect(status).toContainText("Đúng cả 3 bước");
  await lab.getByRole("button", { name: "Đặt lại" }).click();
  await expect(status).toContainText("0/3");
  await page.getByText("Khi nào cần đăng nhập?").click();
  await expect(
    page.getByText(/Bạn có thể xem bài học và thử Playground/),
  ).toBeVisible();
});

test("guest can browse featured courses, choose a goal and filter Java independently of JavaScript", async ({
  page,
}) => {
  const items = [
    "html-nhap-mon",
    "javascript-can-ban",
    "python-co-ban",
    "java-nhap-mon",
    "sql-nhap-mon",
  ].map((slug) => ({ slug, title: slug, summary: "Bài tập mẫu" }));
  await page.route("**/api/v1/courses?*", (route) =>
    route.fulfill({
      json: {
        items,
        page: 0,
        size: 12,
        totalElements: items.length,
        totalPages: 1,
      },
    }),
  );
  await page.route(/\/api\/v1\/courses\/[a-z-]+$/, (route) => {
    const course = items.find((item) =>
      route
        .request()
        .url()
        .endsWith("/" + item.slug),
    );
    return route.fulfill({ json: { ...course, lessons: [] } });
  });
  await page.goto("/");
  const shelf = page.getByRole("region", { name: "Khóa học nổi bật" });
  const first = shelf.getByRole("heading", { level: 3 }).first();
  await expect(first).toHaveText("python-co-ban");
  await shelf.getByRole("button", { name: "Các khóa học tiếp theo" }).click();
  await expect(first).toHaveText("java-nhap-mon");
  await shelf.getByRole("button", { name: "Các khóa học trước" }).click();
  await expect(first).toHaveText("python-co-ban");
  const guide = page.getByRole("region", { name: "Gợi ý theo mục tiêu" });
  await guide.getByRole("button", { name: "Làm quen backend" }).click();
  await expect(
    guide.getByRole("link", { name: /java-nhap-mon/ }),
  ).toHaveAttribute("href", "/courses/java-nhap-mon");
  await page
    .getByRole("link", { name: "Khám phá khóa học", exact: true })
    .click();
  await expect(page).toHaveURL(/\/courses$/);
  await page.getByRole("button", { name: "Java", exact: true }).click();
  await expect(page.getByRole("heading", { level: 3 })).toHaveText([
    "java-nhap-mon",
  ]);
});
