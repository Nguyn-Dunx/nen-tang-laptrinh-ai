import { expect, test } from "@playwright/test";
import { registerLearner } from "./helpers";

test("level names remain clear of skill cards and arrows at desktop and phone widths", async ({
  page,
}) => {
  await page.goto("/roadmaps?view=skills");
  const graph = page.getByRole("region", { name: "Sơ đồ lộ trình" });
  await expect(graph.locator("svg > path[marker-end]")).toHaveCount(7);
  await page.evaluate(() => document.fonts.ready);
  for (const width of [320, 390, 768, 960, 1280, 1920, 2560]) {
    await page.setViewportSize({ width, height: 900 });
    await expect
      .poll(
        () =>
          graph.evaluate((el) => {
            const overlap = (a: DOMRect, b: DOMRect) =>
              a.left < b.right &&
              a.right > b.left &&
              a.top < b.bottom &&
              a.bottom > b.top;
            const names = Array.from(
              el.querySelectorAll("[data-level-label] h3"),
              (n) => n.getBoundingClientRect(),
            );
            const nodes = Array.from(
              el.querySelectorAll("[data-roadmap-node]"),
              (n) => n.getBoundingClientRect(),
            );
            const paths = Array.from(
              el.querySelectorAll<SVGPathElement>("svg>path[marker-end]"),
            );
            return {
              width: document.documentElement.scrollWidth,
              labels: names.length,
              obscured: names.some(
                (label) =>
                  nodes.some((box) => overlap(label, box)) ||
                  paths.some((path) =>
                    overlap(label, path.getBoundingClientRect()),
                  ),
              ),
            };
          }),
        { message: "Roadmap geometry at " + width },
      )
      .toEqual({ width, labels: 5, obscured: false });
  }
});

test("changing roadmap view preserves selection and mobile keyboard focus returns to the chosen skill", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/roadmaps?view=skills");
  const skill = page.locator('[data-roadmap-node="python"] button');
  await skill.focus();
  await skill.press("Enter");
  const detail = page.getByRole("complementary", {
    name: "Năng lực được chọn",
  });
  await expect(detail).toBeFocused();
  await expect(
    detail.getByRole("link", { name: "Mở khóa học" }),
  ).toHaveAttribute("href", "/courses/python-co-ban");
  await detail.getByRole("button", { name: "Quay lại sơ đồ" }).click();
  await expect(skill).toBeFocused();
  await page.getByRole("button", { name: "Danh sách", exact: true }).click();
  await expect(
    page.getByRole("region", { name: "Danh sách lộ trình" }),
  ).toBeVisible();
  await expect(skill).toHaveAttribute("aria-pressed", "true");
  await detail.getByRole("button", { name: "Dữ liệu & API" }).click();
  await page.getByRole("button", { name: "Sơ đồ", exact: true }).click();
  await expect(
    page.locator('[data-roadmap-node="data"] button'),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("svg > path[marker-end]")).toHaveCount(7);
});

test("Java career stages support direct links and keep local checks separate", async ({
  page,
}) => {
  await page.goto("/roadmaps");
  const levels = page.getByRole("navigation", { name: "Cấp bậc Java Backend" });
  await expect(levels.getByRole("link")).toHaveCount(4);
  await expect(page.locator("article")).toContainText("Stream API");
  await page.getByRole("checkbox").first().check();
  for (const [name, example] of [
    ["Junior", "Testcontainers"],
    ["Middle", "Outbox"],
    ["Senior", "Strangler Fig"],
  ]) {
    await levels.getByRole("link", { name: new RegExp(name) }).click();
    await expect(page).toHaveURL(new RegExp("level=" + name.toLowerCase()));
    await expect(page.locator("article")).toContainText(example);
    await expect(page.getByRole("checkbox").first()).not.toBeChecked();
  }
  await levels.getByRole("link", { name: /Fresher/ }).click();
  await expect(page).toHaveURL(/level=fresher/);
  await page.reload();
  await expect(page.getByRole("checkbox").first()).toBeChecked();
  for (const width of [390, 1024, 1366, 1920]) {
    await page.setViewportSize({ width, height: 840 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBe(width);
  }
});

test("career results come from the signed-in learner's lesson and graded quiz", async ({
  page,
}) => {
  await registerLearner(page);
  await page.goto("/roadmaps");
  const nav = page.getByRole("navigation", { name: "Hướng nghề nghiệp" });
  await expect(nav.getByRole("link")).toHaveCount(5);
  for (const name of [
    "Frontend Developer",
    "DevOps",
    "Data Engineer",
    "Python Backend",
  ]) {
    await nav.getByRole("link", { name }).click();
    await expect(
      page.getByRole("navigation", { name: "Cấp bậc " + name }),
    ).toBeVisible();
    await expect(page.locator("article dt")).toHaveCount(4);
  }
  const result = page.getByRole("progressbar", { name: "Tiến độ nghề nghiệp" });
  await expect(result).toHaveAttribute("value", "0");
  await page.getByRole("checkbox").first().click();
  await expect(page.getByRole("checkbox").first()).toBeChecked();
  await page.reload();
  await expect(page.getByRole("checkbox").first()).toBeChecked();
  await expect(result).toHaveAttribute("value", "0");
  await page
    .locator("article dd")
    .first()
    .getByRole("link", { name: "Làm quiz" })
    .click();
  const quiz = page.getByRole("region", { name: "Quiz cuối bài" });
  await quiz.getByRole("radio", { name: /set các mã đã thấy/ }).check();
  await quiz.getByRole("button", { name: "Chấm quiz" }).click();
  await expect(quiz).toContainText("Đúng 1/1");
  await page
    .getByRole("button", { name: "Hoàn thành bài học", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Đã hoàn thành", exact: true }),
  ).toBeDisabled();
  await page
    .getByRole("link", { name: "Trở về lộ trình Python Backend" })
    .click();
  await expect(result).toHaveAttribute("value", "1");
  await expect(page.locator("article dt").first()).toContainText("Đã đạt");
  await page
    .locator("article")
    .getByRole("link", { name: /Làm sạch nhật ký/ })
    .click();
  await expect(page).toHaveURL(/exercises\/\d+/);
});
