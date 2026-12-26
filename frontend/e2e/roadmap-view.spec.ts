import { expect, test } from "@playwright/test";

test("level names remain clear of skill cards and arrows at desktop and phone widths", async ({
  page,
}) => {
  await page.goto("/roadmaps");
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
  await page.goto("/roadmaps");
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
