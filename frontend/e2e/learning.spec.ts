import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import {
  fillCredentials,
  pilotCourse,
  pilotLesson,
  registerLearner,
  testPassword,
} from "./helpers";

test("lesson progress survives reload and Continue Learning opens the persisted recommendation", async ({
  page,
}) => {
  await registerLearner(page);
  await page.goto(pilotLesson);
  const progress = page.getByRole("region", { name: "Tiến độ bài học" });
  await expect(
    progress.getByRole("button", { name: "Hoàn thành bài học", exact: true }),
  ).toBeEnabled();
  await page.goto(`/courses/${pilotCourse}`);
  const courseResume = page.getByRole("link", {
    name: "Tiếp tục khóa học",
    exact: true,
  });
  await expect(courseResume).toHaveAttribute("href", pilotLesson);
  await courseResume.click();
  await progress
    .getByRole("button", { name: "Hoàn thành bài học", exact: true })
    .click();
  const lesson = await (await page.request.get(`/api/v1${pilotLesson}`)).json();
  const nextLesson = `/courses/${pilotCourse}/lessons/${lesson.nextLessonSlug}`;
  await expect(progress.getByRole("link")).toHaveAttribute("href", nextLesson);
  await page.reload();
  await expect(progress.getByRole("link")).toHaveAttribute("href", nextLesson);

  const response = await page.request.get(
    `/api/v1/me/learning/courses/${pilotCourse}`,
  );
  expect(response.status()).toBe(200);
  const saved = await response.json();
  expect(saved.completedLessons).toBe(1);
  expect(
    saved.lessons.find(
      (lesson: { lessonSlug: string }) => lesson.lessonSlug === "dieu-kien",
    ).status,
  ).toBe("COMPLETED");
  const recommendation = await (
    await page.request.get("/api/v1/me/learning/continue")
  ).json();
  expect(recommendation.item).not.toBeNull();
  await page.goto("/dashboard");
  await expect(
    page.getByRole("heading", {
      name: "Góc học tập",
      exact: true,
    }),
  ).toBeVisible();
  const resume = page.getByRole("link", {
    name: "Tiếp tục bài học",
    exact: true,
  });
  const expectedPath = `/courses/${recommendation.item.courseSlug}/lessons/${recommendation.item.lessonSlug}`;
  await expect(resume).toHaveAttribute("href", expectedPath);
  await expect(
    page.getByText(`1/${saved.totalLessons} bài hoàn thành`, { exact: true }),
  ).toBeVisible();
  await resume.click();
  await expect(page).toHaveURL(new RegExp(`${expectedPath}$`));
});

test("switching accounts within the app clears the previous learner's progress and Python draft", async ({
  page,
}) => {
  await registerLearner(page);
  await page.goto(pilotLesson);
  await page
    .getByRole("button", { name: "Hoàn thành bài học", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Bạn đã hoàn thành bài học này" }),
  ).toBeVisible();
  const exerciseLink = page.getByRole("link", { name: /Qua ngưỡng điểm/ });
  const workspacePath = await exerciseLink.getAttribute("href");
  expect(workspacePath).toBeTruthy();
  await exerciseLink.click();
  const editor = page.locator(".cm-content[contenteditable=true]");
  const firstDraft = 'print("draft for first account")';
  await editor.fill(firstDraft);
  await expect(editor).toHaveText(firstDraft);
  await page
    .getByRole("button", { name: "Đăng xuất", exact: true })
    .first()
    .click();
  await page
    .getByRole("link", { name: "Đăng nhập", exact: true })
    .first()
    .click();
  await page.getByRole("link", { name: "Tạo tài khoản", exact: true }).click();
  await expect(
    page.getByRole("heading", {
      name: "Bắt đầu hành trình của bạn",
      exact: true,
    }),
  ).toBeVisible();
  await fillCredentials(
    page,
    `isolated-${randomUUID()}@example.test`,
    testPassword,
  );
  await page
    .getByRole("button", { name: "Tạo tài khoản", exact: true })
    .click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(
    page.getByRole("heading", {
      name: "Chưa có bài học để tiếp tục",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Tiếp tục bài học", exact: true }),
  ).toHaveCount(0);
  const saved = await (
    await page.request.get(`/api/v1/me/learning/courses/${pilotCourse}`)
  ).json();
  expect(saved.completedLessons).toBe(0);
  expect(
    await page.evaluate(() =>
      Object.keys(sessionStorage).filter((key) =>
        key.startsWith("edusky:exercise:"),
      ),
    ),
  ).toEqual([]);
  await page.goto(workspacePath!);
  await expect(editor).toBeVisible();
  await expect(editor).not.toHaveText(firstDraft);
  await page.goto(pilotLesson);
  await expect(
    page.getByRole("button", { name: "Hoàn thành bài học", exact: true }),
  ).toBeEnabled();
});

test("a guest can select a public roadmap step and open the selected lesson", async ({
  page,
}) => {
  await page.goto("/roadmaps");
  await page.locator(`a[href='/roadmaps/${pilotCourse}']`).click();
  const response = await page.request.get(`/api/v1/roadmaps/${pilotCourse}`);
  expect(response.status()).toBe(200);
  const roadmap = await response.json();
  expect(roadmap.nodes.length).toBeGreaterThan(1);
  const step = roadmap.nodes.at(-1);
  const graph = page.getByRole("region", { name: "Các bước trong lộ trình" });
  const node = graph.getByRole("button").filter({ hasText: step.title });
  await node.click();
  await expect(node).toHaveAttribute("aria-pressed", "true");
  const selected = page.getByRole("complementary", {
    name: "Bài học được chọn",
  });
  await expect(
    selected.getByRole("heading", { name: step.title, exact: true }),
  ).toBeVisible();
  await expect(
    selected.getByRole("link", { name: "Mở bài học", exact: true }),
  ).toHaveAttribute(
    "href",
    `/courses/${pilotCourse}/lessons/${step.lessonSlug}`,
  );
  await selected.getByRole("link", { name: "Mở bài học", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/lessons/${step.lessonSlug}$`));
});
