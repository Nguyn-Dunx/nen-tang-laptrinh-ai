import { expect, test } from "@playwright/test";
import { pilotLesson } from "./helpers";

test("copy writes the complete Markdown code block using the keyboard", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(pilotLesson);
  const content = page.locator(".lesson-article .markdown");
  const code = await content.locator("pre code").first().textContent();
  expect(code?.trim().split("\n").length).toBeGreaterThan(1);
  const button = content.getByRole("button", { name: "Sao chép mã" }).first();
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(content.getByText("Đã sao chép mã.")).toBeVisible();
  const clipboard = await page.evaluate(() => navigator.clipboard.readText());
  expect(clipboard.replaceAll("\r\n", "\n")).toBe(code);
});

test("copy reports clipboard rejection and leaves the code selectable", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator.clipboard, "writeText", {
      value: () =>
        Promise.reject(new DOMException("Denied", "NotAllowedError")),
    });
  });
  await page.goto(pilotLesson);
  const content = page.locator(".lesson-article .markdown");
  await content
    .getByRole("button", { name: "Sao chép mã" })
    .first()
    .press("Space");
  await expect(
    content.getByText("Không thể sao chép.", { exact: false }),
  ).toBeVisible();
  await expect(content.locator("pre code").first()).toBeVisible();
});
