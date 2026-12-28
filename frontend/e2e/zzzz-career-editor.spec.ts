import { expect, test } from "@playwright/test";
import { fillCredentials, registerLearner, testPassword } from "./helpers";

test("admin publishes a career, learner sets a goal, restore stays private until publication", async ({
  page,
  browser,
  baseURL,
}) => {
  const learner = await browser.newPage({ baseURL });
  const name = "Mobile Developer";
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const status = (text: string) =>
    expect(page.getByRole("status").filter({ hasText: text })).toBeVisible();
  const visible = async () => {
    const response = await learner.request.get("/api/v1/careers");
    expect(response.ok()).toBeTruthy();
    return ((await response.json()) as { track: string; name: string }[])
      .filter((row) => row.track === "mobile-sample")
      .map((row) => row.name);
  };
  try {
    await page.goto("/login?returnTo=%2Fadmin%2Froadmaps");
    await fillCredentials(page, process.env.E2E_ADMIN_EMAIL!, testPassword);
    await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    await button("Nhân bản").click();
    await page.getByLabel("Tên lộ trình", { exact: true }).fill(name);
    await page
      .getByLabel("Đường dẫn lộ trình", { exact: true })
      .fill("mobile-sample");
    page.once("dialog", (d) => void d.dismiss());
    await button("Tạo lộ trình").click();
    await expect(page.getByLabel("Tên lộ trình", { exact: true })).toHaveValue(
      name,
    );
    page.on("dialog", (d) => void d.accept());
    await button("Lưu nháp").click();
    await status("Lưu nháp thành công · v1");
    expect(await visible()).toEqual([]);
    await button("Xem trước").click();
    await button("Xuất bản").click();
    await status("Xuất bản thành công · v2");
    expect(await visible()).toEqual(Array(4).fill(name));
    await registerLearner(learner);
    await learner.goto("/roadmaps?career=mobile-sample");
    await expect(
      learner.getByRole("region", { name: "Kế hoạch nghề nghiệp" }),
    ).toContainText(name);
    await learner
      .getByRole("button", { name: "Kiểm tra đầu vào", exact: true })
      .click();
    const questions = learner.locator("form fieldset");
    await expect(questions).toHaveCount(4);
    for (const question of await questions.all())
      await question.getByRole("radio").first().check();
    await learner.getByRole("button", { name: "Xem kết quả" }).click();
    await learner.getByRole("button", { name: /^Chọn bậc / }).click();
    await expect(
      learner.getByRole("button", { name: /^Chọn bậc / }),
    ).toHaveCount(0);
    await learner.goto("/dashboard");
    const goal = learner.getByRole("region", { name: "Mục tiêu nghề nghiệp" });
    await expect(goal).toContainText(name);
    await expect(goal.getByRole("link", { name: "Học tiếp" })).toHaveAttribute(
      "href",
      /^\/courses\//,
    );
    await goal.getByRole("link", { name: "Học tiếp" }).click();
    await learner
      .getByRole("link", { name: "Trở về lộ trình " + name })
      .click();
    await expect(learner).toHaveURL(/roadmaps\?career=mobile-sample&level=/);
    await button("Thông tin").click();
    await page.getByLabel("Tên lộ trình", { exact: true }).fill(name + " II");
    await button("Lưu nháp").click();
    await status("Lưu nháp thành công · v3");
    expect(await visible()).toEqual(Array(4).fill(name));
    await button("Lịch sử").click();
    await button("Khôi phục v1").click();
    await status("Khôi phục thành công · v4");
    expect(await visible()).toEqual(Array(4).fill(name));
    await button("Thông tin").click();
    await expect(page.getByLabel("Tên lộ trình", { exact: true })).toHaveValue(
      name,
    );
    await button("Lịch sử").click();
    await button("Lưu trữ lộ trình").click();
    await status("Lưu trữ thành công · v5");
    expect(await visible()).toEqual([]);
  } finally {
    await learner.close();
  }
});
