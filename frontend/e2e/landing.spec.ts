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
  const completed = lab.locator('label[data-complete="true"]');
  await expect(completed).toHaveCount(0);
  await lab.getByRole("button", { name: "Màu tím" }).click();
  await expect(status).toContainText("1/3");
  await expect(completed).toHaveCount(1);
  await lab.getByLabel("Độ bo góc").fill("50");
  await expect(status).toContainText("2/3");
  await lab.getByLabel("Góc xoay").fill("15");
  await expect(status).toContainText("Đúng cả 3 bước");
  await expect(completed).toHaveCount(3);
  await lab.getByRole("button", { name: "Đặt lại" }).click();
  await expect(status).toContainText("0/3");
  await expect(completed).toHaveCount(0);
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

test("the welcome scene respects motion preferences and keeps the coding link usable", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const scene = page
    .locator('main svg[aria-hidden="true"]')
    .filter({ hasText: "Chào bạn!" });
  await expect(scene).toHaveCount(1);
  await expect(scene).toHaveCSS("opacity", "0");
  const action = page.getByRole("link", { name: "Thử viết code" });
  await action.focus();
  await expect(action).toBeFocused();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect(scene).toHaveCSS("opacity", "1");
  await expect
    .poll(() =>
      scene.evaluate((el) => el.getAnimations({ subtree: true }).length),
    )
    .toBeGreaterThan(0);
  await action.press("Enter");
  await expect(
    page.getByRole("region", { name: "Thử viết CSS" }),
  ).toBeInViewport();
});

test("the meadow switches from the sky and moon without a toolbar", async ({
  page,
}) => {
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const scene = page.locator("main canvas").first();
  await expect(scene).toBeVisible();
  await expect(
    page.getByRole("group", { name: "Khám phá bức tranh" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", {
      name: /^(Bắn pháo hoa|Dừng hiệu ứng|Ban ngày|Đêm sao)$/,
    }),
  ).toHaveCount(0);
  await button("Chuyển sang ban đêm").click();
  await button("Vuốt ve mèo").press("Enter");
  await expect(page.locator('svg[data-action="meow"]')).toContainText(
    "Meo! Meo!",
  );
  await button("Chạy lệnh in sao").click();
  await expect(page.locator('svg[data-action="stars"]')).toContainText("★★★★★");
  await expect(button("Chuyển sang ban ngày")).toBeVisible();
  const box = (await scene.boundingBox())!;
  await page.mouse.click(
    box.x + (box.width * 456) / 720,
    box.y + (box.height * 35) / 257,
  );
  await button("Chuyển sang ban đêm").press("Space");
  await expect(button("Chuyển sang ban ngày")).toBeVisible();
});

test("a static version of each interaction fits a phone with reduced motion", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Dừng hiệu ứng" }),
  ).toBeHidden();
  await page.getByRole("button", { name: "Chuyển sang ban đêm" }).click();
  await page.getByRole("button", { name: "Chạy lệnh in sao" }).click();
  await expect(page.locator('svg[data-action="stars"]')).toHaveCSS(
    "opacity",
    "1",
  );
  await page.getByRole("button", { name: "Vuốt ve mèo" }).click();
  await expect(page.locator('svg[data-action="meow"]')).toContainText(
    "Meo! Meo!",
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
});
