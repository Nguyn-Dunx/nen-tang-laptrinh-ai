import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  fixtureSql,
  mailLink,
  pilotLesson,
  registerLearner,
  resetTutorMinute,
  writeApi,
} from "./helpers";

function tutorPanel(page: Page) {
  return page.locator("details").filter({ hasText: "Gia sư EduSky" });
}

async function ask(panel: Locator, question: string) {
  await panel.getByLabel("Câu hỏi của bạn", { exact: true }).fill(question);
  await panel
    .getByRole("button", { name: /^(Gửi câu hỏi|Gửi lại câu hỏi)$/ })
    .click();
}

test("Tutor uses real lesson context, redacts email and forgets local conversation after reload", async ({
  page,
}) => {
  await registerLearner(page, true);
  await page.goto(pilotLesson);
  const panel = tutorPanel(page);
  const request = page.waitForRequest(
    (request) =>
      request.url().endsWith("/api/v1/tutor/hints") &&
      request.method() === "POST",
  );
  await ask(panel, "Giải thích điều kiện if cho learner@example.test");
  expect((await request).postDataJSON()).toEqual({
    courseSlug: "python-co-ban",
    lessonSlug: "dieu-kien",
    question: "Giải thích điều kiện if cho learner@example.test",
  });
  const history = panel.getByRole("list", {
    name: "Các câu hỏi và gợi ý trong trang này",
  });
  await expect(history.getByText("Gợi ý bậc 1", { exact: true })).toBeVisible();
  await expect(
    history.getByText(/Gợi ý kiểm thử cho bài.*\[email\]/),
  ).toBeVisible();
  const helpfulButton = history.getByRole("button", {
    name: "Hữu ích",
    exact: true,
  });
  const notHelpfulButton = history.getByRole("button", {
    name: "Chưa hữu ích",
    exact: true,
  });
  await expect(helpfulButton).toHaveAttribute("aria-pressed", "false");
  const firstRating = page.waitForResponse(
    (response) =>
      response.url().endsWith("/feedback") && response.request().method() === "PUT",
  );
  await helpfulButton.click();
  expect((await firstRating).status()).toBe(200);
  await expect(helpfulButton).toHaveAttribute("aria-pressed", "true");
  const changedRating = page.waitForResponse(
    (response) =>
      response.url().endsWith("/feedback") && response.request().method() === "PUT",
  );
  await notHelpfulButton.click();
  expect((await changedRating).status()).toBe(200);
  await expect(notHelpfulButton).toHaveAttribute("aria-pressed", "true");
  await expect(helpfulButton).toHaveAttribute("aria-pressed", "false");
  await expect(
    panel.getByLabel("Câu hỏi của bạn", { exact: true }),
  ).toHaveValue("");
  await page.reload();
  await expect(history).toHaveCount(0);
});

test("exercise Tutor sends its context and escalates hints from the learner's real grading history", async ({
  page,
}) => {
  await registerLearner(page, true);
  const exercises = await (
    await page.request.get(
      "/api/v1/courses/python-co-ban/lessons/dieu-kien/exercises",
    )
  ).json();
  const exerciseId = exercises[0].id;
  for (let attempt = 0; attempt < 2; attempt++) {
    const submitted = await writeApi(
      page.request,
      `/exercises/${exerciseId}/submissions`,
      { language: "python", source_code: 'print("fixture-wrong")' },
    );
    expect(submitted.status()).toBe(202);
    const { submission_id: id } = await submitted.json();
    await expect(async () => {
      const result = await (
        await page.request.get(`/api/v1/submissions/${id}`)
      ).json();
      expect(result.status).toBe("DONE");
      expect(result.verdict).toBe("WRONG_ANSWER");
    }).toPass({ timeout: 30_000 });
  }
  await page.goto(pilotLesson);
  await page.getByRole("link", { name: /Qua ngưỡng điểm/ }).click();
  await expect(page).toHaveURL(new RegExp(`/exercises/${exerciseId}\\?`));
  const panel = tutorPanel(page);
  await panel.locator("summary").click();
  const request = page.waitForRequest(
    (request) =>
      request.url().endsWith("/api/v1/tutor/hints") &&
      request.method() === "POST",
  );
  await ask(panel, "Mình đã thử hai lần, gợi ý bước tiếp theo");
  expect((await request).postDataJSON()).toMatchObject({
    courseSlug: "python-co-ban",
    lessonSlug: "dieu-kien",
    exerciseId,
  });
  await expect(panel.getByText("Gợi ý bậc 2", { exact: true })).toBeVisible();

  const unrelatedLesson = "xin-chao-python";
  const contextCheck = page.waitForResponse((response) =>
    response.url().endsWith(`/lessons/${unrelatedLesson}/exercises`),
  );
  await page.goto(
    `/exercises/${exerciseId}?course=python-co-ban&lesson=${unrelatedLesson}`,
  );
  expect((await contextCheck).ok()).toBe(true);
  await expect(
    page.getByRole("link", { name: "Khám phá khóa học", exact: true }),
  ).toBeVisible();
  await expect(panel).toHaveCount(0);
});

test("Tutor retains a failed question, supports explicit retry and enforces minute and daily quotas", async ({
  page,
}) => {
  const account = await registerLearner(page, true);
  await page.goto(pilotLesson);
  const panel = tutorPanel(page);
  await ask(panel, "[fixture:provider-unavailable] Hãy giải thích if");
  await expect(panel.getByRole("alert")).toContainText("Câu hỏi vẫn được giữ");
  await expect(
    panel.getByLabel("Câu hỏi của bạn", { exact: true }),
  ).toHaveValue("[fixture:provider-unavailable] Hãy giải thích if");
  await ask(panel, "Gợi ý thứ nhất");
  await expect(panel.getByRole("listitem")).toHaveCount(1);
  resetTutorMinute(account.id);
  await ask(panel, "Gợi ý thứ hai");
  await expect(panel.getByRole("listitem")).toHaveCount(2);
  await ask(panel, "Gợi ý thứ ba");
  await expect(panel.getByRole("listitem")).toHaveCount(3);
  await ask(panel, "Câu hỏi vượt tốc độ");
  await expect(panel.getByRole("alert")).toContainText("trong thời gian ngắn");
  await expect(
    panel.getByLabel("Câu hỏi của bạn", { exact: true }),
  ).toHaveValue("Câu hỏi vượt tốc độ");
  resetTutorMinute(account.id);
  await panel
    .getByRole("button", { name: "Gửi lại câu hỏi", exact: true })
    .click();
  await expect(panel.getByRole("alert")).toContainText("00:00 UTC");
  // Three successful hints after a provider error prove that the failed call refunded its daily reservation.
  await expect(panel.getByRole("listitem")).toHaveCount(3);
});

test("unverified learner can recover from the real verification gate and ask again", async ({
  page,
}) => {
  const account = await registerLearner(page);
  await page.goto(pilotLesson);
  const panel = tutorPanel(page);
  await ask(panel, "Mình chưa hiểu điều kiện");
  await expect(panel.getByRole("alert")).toContainText(
    "Xác minh email của bạn",
  );
  await panel
    .getByRole("link", { name: "Xác minh email", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Gửi email xác minh", exact: true })
    .click();
  await page.goto(await mailLink(account.email, "/verify-email"));
  await page
    .getByRole("button", { name: "Xác minh email", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Email đã được xác minh", exact: true }),
  ).toBeVisible();
  await page.goto(pilotLesson);
  await ask(panel, "Mình chưa hiểu điều kiện");
  await expect(panel.getByText("Gợi ý bậc 1", { exact: true })).toBeVisible();
});

test("disabled provider and missing CSRF are real backend errors with preserved input", async ({
  page,
}) => {
  await registerLearner(page, true);
  await page.goto(pilotLesson);
  const panel = tutorPanel(page);
  await page.route(
    "**/api/v1/tutor/hints",
    async (route) => {
      const response = await route.fetch({
        url: "http://127.0.0.1:18090/api/v1/tutor/hints",
      });
      expect(response.status()).toBe(503);
      await route.fulfill({ response });
    },
    { times: 1 },
  );
  await ask(panel, "Câu hỏi khi gia sư tắt");
  await expect(panel.getByRole("alert")).toContainText(
    "đang tạm thời không khả dụng",
  );
  await expect(
    panel.getByLabel("Câu hỏi của bạn", { exact: true }),
  ).toHaveValue("Câu hỏi khi gia sư tắt");
  await page.route(
    "**/api/v1/tutor/hints",
    async (route) => {
      const headers = route.request().headers();
      delete headers["x-csrf-token"];
      delete headers["x-xsrf-token"];
      await route.continue({ headers });
    },
    { times: 1 },
  );
  const rejected = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/v1/tutor/hints") &&
      response.status() === 403,
  );
  await panel
    .getByRole("button", { name: "Gửi lại câu hỏi", exact: true })
    .click();
  await rejected;
  await expect(panel.getByRole("alert")).toContainText(
    /chưa có quyền|tải lại trang/,
  );
  await expect(
    panel.getByLabel("Câu hỏi của bạn", { exact: true }),
  ).toHaveValue("Câu hỏi khi gia sư tắt");
  await panel
    .getByRole("button", { name: "Gửi lại câu hỏi", exact: true })
    .click();
  await expect(panel.getByText("Gợi ý bậc 1", { exact: true })).toBeVisible();
});

test("expired real session returns 401 and sends the learner back to sign in", async ({
  page,
}) => {
  const account = await registerLearner(page, true);
  await page.goto(pilotLesson);
  const panel = tutorPanel(page);
  await expect(
    panel.getByLabel("Câu hỏi của bạn", { exact: true }),
  ).toBeVisible();
  fixtureSql(
    `DELETE FROM spring_session WHERE principal_name = '${account.email}'`,
  );
  const unauthorized = page.waitForResponse(
    (response) =>
      response.url().endsWith("/api/v1/tutor/hints") &&
      response.status() === 401,
  );
  await ask(panel, "Câu hỏi sau khi phiên hết hạn");
  await unauthorized;
  await expect(page).toHaveURL(/\/login\?.*expired=1/);
  await expect(
    page.getByText(
      "Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại để tiếp tục.",
      { exact: true },
    ),
  ).toBeVisible();
  expect((await page.request.get("/api/v1/auth/me")).status()).toBe(401);
});

test("Tutor validates Unicode length and preserves a question after connection failure", async ({
  page,
}) => {
  await registerLearner(page, true);
  await page.goto(pilotLesson);
  const panel = tutorPanel(page);
  const input = panel.getByLabel("Câu hỏi của bạn", { exact: true });
  await input.fill("😀".repeat(1000));
  await expect(
    panel.getByRole("button", { name: "Gửi câu hỏi", exact: true }),
  ).toBeEnabled();
  await input.fill("😀".repeat(1001));
  await expect(input).toHaveAttribute("aria-invalid", "true");
  await expect(
    panel.getByRole("button", { name: "Gửi câu hỏi", exact: true }),
  ).toBeDisabled();
  await page.route(
    "**/api/v1/tutor/hints",
    (route) => route.abort("connectionfailed"),
    { times: 1 },
  );
  await ask(panel, "Giữ câu hỏi khi mất kết nối");
  await expect(panel.getByRole("alert")).toContainText(
    "Chưa kết nối được đến máy chủ",
  );
  await expect(input).toHaveValue("Giữ câu hỏi khi mất kết nối");
  await panel
    .getByRole("button", { name: "Gửi lại câu hỏi", exact: true })
    .click();
  await expect(panel.getByText("Gợi ý bậc 1", { exact: true })).toBeVisible();
});
