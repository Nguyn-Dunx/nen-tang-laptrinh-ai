import { expect, test } from "@playwright/test";
import type { CourseDetail } from "../src/lib/catalog";
import { pilotCourse, pilotLesson } from "./helpers";

test("lesson navigation uses fallback labels and fits long titles at 360 px", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const longTitle = "Tên bài rất dài " + "không-ngắt-dòng-".repeat(14);
  const { promise, resolve } = Promise.withResolvers<void>();
  await page.route(`**/api/v1/courses/${pilotCourse}`, async (route) => {
    const response = await route.fetch();
    const data: CourseDetail = await response.json();
    const lessons = data.lessons.map((lesson) => ({
      ...lesson,
      title: longTitle,
    }));
    await promise;
    await route.fulfill({ response, json: { ...data, lessons } });
  });
  await page.goto(pilotLesson);
  const navigation = page.getByRole("navigation", { name: "Chuyển bài học" });
  try {
    await expect(
      navigation.getByRole("link", { name: "Bài trước", exact: true }),
    ).toBeVisible();
    await expect(
      navigation.getByRole("link", { name: "Bài tiếp theo", exact: true }),
    ).toBeVisible();
  } finally {
    resolve();
  }
  await expect(
    navigation.getByRole("link", { name: /^Bài tiếp theo Tên bài rất dài/ }),
  ).toBeVisible();
  expect(
    await navigation.evaluate((element) => element.scrollWidth),
  ).toBeLessThanOrEqual(360);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
});

test("first and final lessons still lead back to the course", async ({
  page,
}) => {
  const response = await page.request.get(`/api/v1/courses/${pilotCourse}`);
  expect(response.ok()).toBeTruthy();
  const { lessons }: CourseDetail = await response.json();
  const path = `/courses/${pilotCourse}`;
  const navigation = page.getByRole("navigation", { name: "Chuyển bài học" });
  await page.goto(`${path}/lessons/${lessons[0].slug}`);
  await expect(
    navigation.getByRole("link", { name: "Về khóa học" }),
  ).toHaveAttribute("href", path);
  await expect(
    navigation.getByRole("link", { name: `Bài tiếp theo ${lessons[1].title}` }),
  ).toBeVisible();
  await page.goto(`${path}/lessons/${lessons.at(-1)!.slug}`);
  await expect(
    navigation.getByRole("link", { name: "Xem lại mục lục" }),
  ).toHaveAttribute("href", path);
});
