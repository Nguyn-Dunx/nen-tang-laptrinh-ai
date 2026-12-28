// Read-only smoke check of the dedicated demo stack. Run with Node and Playwright.
import { chromium, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
const baseURL = "http://127.0.0.1:3000";
const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    baseURL,
    viewport: { width: 1366, height: 900 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  async function api(suffix) {
    const res = await page.request.get("/api/v1" + suffix, { maxRedirects: 0 });
    expect(res.status(), suffix).toBe(200);
    return res.json();
  }
  const careers = await api("/careers");
  expect(careers).toHaveLength(20);
  expect(new Set(careers.map((stage) => stage.track)).size).toBe(5);
  expect(new Set(careers.map((stage) => stage.exerciseId)).size).toBe(20);
  for (const stage of careers) {
    expect(stage.skills).toHaveLength(4);
    expect(stage.checked).toEqual([false, false]);
    expect(stage.accepted).toBe(false);
    expect(
      stage.skills.every(
        (skill) =>
          !skill.started &&
          !skill.completed &&
          !skill.quizPassed &&
          skill.quizAvailable,
      ),
    ).toBe(true);
    const lab = await api("/exercises/" + stage.exerciseId);
    expect(lab.publicTests).toHaveLength(2);
    expect(lab.title).toBe(stage.exerciseTitle);
    expect(JSON.stringify(lab)).not.toContain("referenceSolution");
  }
  for (const track of new Set(careers.map((stage) => stage.track))) {
    await page.goto("/roadmaps?career=" + track);
    const nav = page.getByRole("navigation", { name: "Hướng nghề nghiệp" });
    await expect(nav.getByRole("link")).toHaveCount(5);
    const stages = careers.filter((s) => s.track === track);
    expect(stages).toHaveLength(4);
    const course = await api("/courses/" + stages[0].skills[0].courseSlug);
    expect(course.lessons).toHaveLength(16);
    for (const stage of stages) {
      await page.goto("/roadmaps?career=" + track + "&level=" + stage.level);
      await expect(page.locator("#career-title")).toHaveText(stage.title);
      await expect(
        page.locator("article a[href='/exercises/" + stage.exerciseId + "']"),
      ).toBeVisible();
      for (const skill of stage.skills) {
        const href =
          "/courses/" + skill.courseSlug + "/lessons/" + skill.lessonSlug;
        const source = href + "?career=" + track + "&level=" + stage.level;
        await expect(
          page.locator('article a[href="' + source + '"]'),
        ).toBeVisible();
        await expect(
          page.locator('article a[href="' + source + '#tinh-huong"]'),
        ).toBeVisible();
        const lesson = await api(href);
        expect(lesson.title).toBe(skill.title);
      }
    }
    console.log(track, "4 stages / 16 lessons OK");
  }
  const posts = await api("/blog");
  expect(posts.length).toBeGreaterThanOrEqual(5);
  for (const post of posts.slice(0, 5)) {
    await page.goto("/blog/" + post.slug);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      post.article.title,
    );
    await expect(page).toHaveTitle(new RegExp("EduSky"));
    expect(
      await page.locator("meta[name=description]").getAttribute("content"),
    ).toBe(post.article.summary);
  }
  console.log("Blog and metadata OK");
  for (const slug of ["web-nhat-ky", "python-thuc-hanh"]) {
    const path = await api("/learning-paths/" + slug);
    expect(path.nodes).toHaveLength(8);
    expect(path.nodes.every((n) => n.available)).toBe(true);
    const placement = await api("/learning-paths/" + slug + "/placement");
    expect(placement.questions).toHaveLength(5);
    expect(JSON.stringify(placement)).not.toContain("correctChoiceId");
    await page.goto("/roadmaps?path=" + slug);
    await expect(
      page.getByRole("heading", { name: path.title, exact: true }),
    ).toBeVisible();
    await expect(page.locator("[data-roadmap-node]")).toHaveCount(8);
    const exercise = path.nodes.find((n) => n.resource.type === "EXERCISE");
    if (exercise) {
      await page.goto("/exercises/" + exercise.resource.exerciseId);
      await expect(
        page.getByRole("button", { name: "Hỏi gia sư" }),
      ).toBeVisible();
    }
    console.log(slug, "published and usable");
  }
  for (const { slug } of (await api("/courses/web-co-ban")).lessons) {
    await page.goto("/courses/web-co-ban/lessons/" + slug);
    if (["thao-tac-form", "du-an-web"].includes(slug)) {
      await expect(page.locator("figure svg[role=img]")).toHaveCount(1);
    }
    if (slug === "thao-tac-form") {
      await expect(
        page.getByRole("link", {
          name: "Một biểu mẫu nên nghe click hay submit?",
        }),
      ).toBeVisible();
    }
    const summary = page
      .locator("summary")
      .filter({ hasText: "Thử đoạn" })
      .first();
    await summary.click({ timeout: 10000 });
    await page.getByRole("button", { name: "Chạy thử", exact: true }).click();
    const preview = page.frameLocator('iframe[title="Kết quả chạy thử Web"]');
    await expect(preview.locator("#preview")).toBeAttached();
    if (slug === "du-an-web") {
      await preview.getByRole("textbox").fill("HTML");
      await preview.getByRole("button", { name: "Thêm" }).click();
      await expect(preview.locator("li")).toHaveText("HTML");
    }
    if (slug === "thao-tac-form") {
      await preview.getByRole("textbox").fill("CSS");
      await preview.getByRole("textbox").press("Enter");
      await expect(preview.locator("p")).toHaveText("CSS");
    }
    if (slug === "bo-dem") {
      await preview.getByRole("button", { name: "Học thêm" }).click();
      await expect(preview.locator("output")).toHaveText("1");
    }
    expect(await preview.locator("body").innerText()).not.toContain(
      "Lỗi JavaScript",
    );
    console.log("Web", slug, "OK");
  }
  const learner = JSON.parse(
    await readFile(
      new URL("../../.local/edusky-demo-accounts.json", import.meta.url),
      "utf8",
    ),
  ).find((a) => a.role === "LEARNER");
  const csrf = await api("/auth/csrf");
  const login = await page.request.post("/api/v1/auth/login", {
    headers: { [csrf.headerName]: csrf.token, Origin: baseURL },
    data: { email: learner.email, password: learner.password },
    maxRedirects: 0,
  });
  expect(login.ok()).toBeTruthy();
  const own = await api("/me/learning/careers");
  expect(own.map((s) => s.id)).toEqual(careers.map((s) => s.id));
  for (const { skills } of own) {
    for (const skill of skills) {
      const quiz = await api(
        "/me/learning/courses/" +
          skill.courseSlug +
          "/lessons/" +
          skill.lessonSlug +
          "/quiz",
      );
      expect(quiz.questions.length).toBeGreaterThan(0);
    }
  }
  console.log("80 career quizzes OK");
  for (const slug of ["web-co-ban", "python-co-ban"]) {
    const path = "/courses/" + slug;
    const lessons = (await api(path)).lessons;
    expect(lessons).toHaveLength(20);
    for (const l of lessons) {
      const url = path + "/lessons/" + l.slug;
      const quiz = await api("/me/learning" + url + "/quiz");
      expect(quiz.questions.length).toBeGreaterThan(0);
      if (slug === "python-co-ban") {
        const exercises = await api(url + "/exercises");
        expect(exercises.length).toBeGreaterThan(0);
        const e = await api("/exercises/" + exercises[0].id);
        expect(e.publicTests.length).toBeGreaterThan(0);
        expect(e.lessonSlug).toBe(l.slug);
      }
    }
    console.log(slug, "20 lessons with quiz OK");
  }
  expect(errors).toEqual([]);
} finally {
  await browser.close();
}
