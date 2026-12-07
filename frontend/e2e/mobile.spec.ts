import { expect, test } from "@playwright/test";
import { pilotLesson, registerLearner } from "./helpers";

test.use({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
});

const browserErrors = new WeakMap<object, string[]>();
test.beforeEach(({ page }) => {
  const errors: string[] = [];
  browserErrors.set(page, errors);
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    // Authenticated state is discovered with /auth/me; guest pages expect its 401.
    if (
      /Failed to load resource: the server responded with a status of 401/.test(
        message.text(),
      )
    )
      return;
    errors.push(message.text());
  });
});
test.afterEach(({ page }) => {
  expect(
    browserErrors.get(page),
    "Unexpected browser runtime/console errors",
  ).toEqual([]);
});

async function expectNoHorizontalOverflow(
  page: import("@playwright/test").Page,
) {
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
}

test("mobile navigation opens the signed-in account without overflowing the viewport", async ({
  page,
}) => {
  const account = await registerLearner(page);
  await page.goto("/dashboard");
  await page
    .getByRole("button", { name: "Mở điều hướng", exact: true })
    .click();
  const navigation = page.getByRole("navigation", {
    name: "Điều hướng trên điện thoại",
  });
  await expect(navigation).toBeVisible();
  await navigation
    .getByRole("link", { name: "Tài khoản", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Tài khoản của bạn", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("definition").filter({ hasText: account.email }),
  ).toBeVisible();
  await expect(navigation).toHaveCount(0);
  await expectNoHorizontalOverflow(page);
});

test("mobile roadmap selection reveals its detail and opens the selected lesson", async ({
  page,
}) => {
  await page.goto("/roadmaps/python-co-ban");
  const graph = page.getByRole("region", { name: "Các bước trong lộ trình" });
  const step = graph.getByRole("button").last();
  await step.click();
  await expect(step).toHaveAttribute("aria-pressed", "true");
  const selected = page.getByRole("complementary", {
    name: "Bài học được chọn",
  });
  const open = selected.getByRole("link", { name: "Mở bài học", exact: true });
  await expect(open).toBeInViewport();
  await expectNoHorizontalOverflow(page);
  const destination = await open.getAttribute("href");
  await open.click();
  await expect(page).toHaveURL(new RegExp(`${destination}$`));
  await expectNoHorizontalOverflow(page);
});

test("mobile Tutor wraps long input and lets the learner clear only the local conversation", async ({
  page,
}) => {
  await registerLearner(page, true);
  await page.goto(pilotLesson);
  const panel = page.locator("details").filter({ hasText: "Gia sư EduSky" });
  const input = panel.getByLabel("Câu hỏi của bạn", { exact: true });
  await input.fill("😀".repeat(1001));
  await expect(
    panel.getByRole("button", { name: "Gửi câu hỏi", exact: true }),
  ).toBeDisabled();
  await expectNoHorizontalOverflow(page);
  await input.fill("Mình nên kiểm tra điều kiện như thế nào?");
  await panel.getByRole("button", { name: "Gửi câu hỏi", exact: true }).click();
  const history = panel.getByRole("list", {
    name: "Các câu hỏi và gợi ý trong trang này",
  });
  await expect(history).toBeVisible();
  await panel
    .getByRole("button", { name: "Xóa các lượt hỏi trong trang", exact: true })
    .click();
  await expect(history).toHaveCount(0);
  await expect(input).toHaveValue("");
  await expectNoHorizontalOverflow(page);
});
