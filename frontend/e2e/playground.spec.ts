import { expect, test } from "@playwright/test";

test("Web playground runs the HTML, CSS and JavaScript sample in its isolated preview", async ({
  page,
}) => {
  await page.goto("/practice");
  await page.getByRole("link", { name: "Thử mã Web", exact: true }).click();
  await expect(page).toHaveURL(/\/playground$/);
  const run = page.getByRole("button", { name: "Chạy thử", exact: true });
  await run.click();
  const iframe = page.locator('iframe[title="Kết quả chạy thử Web"]');
  await expect(iframe).toHaveAttribute("sandbox", "allow-scripts");
  const preview = page.frameLocator('iframe[title="Kết quả chạy thử Web"]');
  await expect(
    preview.getByRole("heading", { name: "Xin chào, Web!" }),
  ).toHaveCSS("color", "rgb(14, 118, 110)");
  await preview.getByRole("button", { name: "Đổi lời chào" }).click();
  await expect(
    preview.getByRole("heading", { name: "Mình vừa viết JavaScript!" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "JavaScript", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Mã JavaScript" })
    .fill('throw new Error("Ví dụ chưa hoàn chỉnh");');
  await run.click();
  await expect(preview.getByRole("alert")).toContainText(
    "Ví dụ chưa hoàn chỉnh",
  );
  await expect(
    page.getByRole("heading", { name: "Thử mã Web", exact: true }),
  ).toBeVisible();
});
