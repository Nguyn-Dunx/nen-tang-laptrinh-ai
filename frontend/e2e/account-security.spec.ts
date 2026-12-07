import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import {
  fillCredentials,
  fixtureSql,
  mailLink,
  registerLearner,
  testPassword,
  writeApi,
} from "./helpers";

test("verification mail opens a scrubbed fragment and its token can only be used once", async ({
  page,
  browser,
}) => {
  const account = await registerLearner(page);
  await page.goto("/account");
  await expect(
    page.getByRole("heading", { name: "Tài khoản của bạn", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Chưa xác minh", { exact: true })).toBeVisible();
  await page.goto("/verify-email");
  await page
    .getByRole("button", { name: "Gửi email xác minh", exact: true })
    .click();
  const link = await mailLink(account.email, "/verify-email");
  await page.goto(link);
  await expect(page).toHaveURL(/\/verify-email$/);
  await page
    .getByRole("button", { name: "Xác minh email", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Email đã được xác minh", exact: true }),
  ).toBeVisible();
  expect(
    (await (await page.request.get("/api/v1/auth/me")).json()).emailVerified,
  ).toBe(true);
  await page.goto("/account");
  await expect(page.getByText("Đã xác minh", { exact: true })).toBeVisible();

  const guest = await browser.newContext();
  try {
    const guestPage = await guest.newPage();
    await guestPage.goto(link);
    await expect(guestPage).toHaveURL(/\/verify-email$/);
    await guestPage
      .getByRole("button", { name: "Xác minh email", exact: true })
      .click();
    await expect(guestPage.getByRole("main").getByRole("alert")).toContainText(
      /hết hạn|đã dùng/,
    );
  } finally {
    await guest.close();
  }
});

test("expired and malformed account tokens show a recoverable error", async ({
  page,
}) => {
  const account = await registerLearner(page);
  expect(
    (await writeApi(page.request, "/auth/email-verification/request")).status(),
  ).toBe(202);
  const link = await mailLink(account.email, "/verify-email");
  fixtureSql(
    `UPDATE account_action_token SET expires_at = CURRENT_TIMESTAMP - interval '1 minute' WHERE account_id = ${account.id} AND purpose = 'VERIFY_EMAIL'`,
  );
  await page.goto(link);
  await page
    .getByRole("button", { name: "Xác minh email", exact: true })
    .click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    /hết hạn|đã dùng/,
  );

  await page.goto("/reset-password#token=invalid");
  await expect(page).toHaveURL(/\/reset-password$/);
  const recovery = page
    .getByRole("main")
    .getByRole("status")
    .filter({ hasText: /Liên kết không hợp lệ/ });
  await expect(recovery).toBeVisible();
  await expect(page.getByLabel("Mật khẩu mới", { exact: true })).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Gửi liên kết đặt lại", exact: true }),
  ).toBeVisible();

  await page.goto(`/reset-password#token=${"a".repeat(43)}`);
  await page.getByLabel("Mật khẩu mới", { exact: true }).fill(testPassword);
  await page
    .getByLabel("Nhập lại mật khẩu mới", { exact: true })
    .fill(testPassword);
  await page
    .getByRole("button", { name: "Lưu mật khẩu mới", exact: true })
    .click();
  await expect(recovery).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Gửi liên kết đặt lại", exact: true }),
  ).toBeVisible();
});

test("password reset consumes mail token, revokes old sessions and accepts the new password", async ({
  page,
  browser,
}) => {
  const account = await registerLearner(page);
  const other = await browser.newContext();
  const otherPage = await other.newPage();
  const newPassword = `new-e2e-password-${randomUUID().slice(0, 8)}`;
  try {
    await otherPage.goto("/login");
    await fillCredentials(otherPage, account.email, testPassword);
    await otherPage
      .getByRole("button", { name: "Đăng nhập", exact: true })
      .click();
    await expect(otherPage).toHaveURL(/\/dashboard$/);

    await page.goto("/reset-password");
    await page.getByLabel("Email", { exact: true }).fill(account.email);
    await page
      .getByRole("button", { name: "Gửi liên kết đặt lại", exact: true })
      .click();
    const link = await mailLink(account.email, "/reset-password");
    await page.goto(link);
    await expect(page).toHaveURL(/\/reset-password$/);
    await page.getByLabel("Mật khẩu mới", { exact: true }).fill(newPassword);
    await page
      .getByLabel("Nhập lại mật khẩu mới", { exact: true })
      .fill(newPassword);
    await page
      .getByRole("button", { name: "Lưu mật khẩu mới", exact: true })
      .click();
    await expect(page).toHaveURL(/\/login\?reset=success$/);
    expect((await otherPage.request.get("/api/v1/auth/me")).status()).toBe(401);
    await fillCredentials(page, account.email, newPassword);
    await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    expect((await page.request.get("/api/v1/auth/me")).status()).toBe(200);
    const token = new URLSearchParams(new URL(link).hash.slice(1)).get("token");
    expect(
      (
        await writeApi(page.request, "/auth/password-reset/confirm", {
          token,
          password: newPassword,
        })
      ).status(),
    ).toBe(400);
  } finally {
    await other.close();
  }
});

test("password reset request gives the same acknowledgement for known and unknown emails", async ({
  page,
}) => {
  const account = await registerLearner(page);
  const known = await writeApi(page.request, "/auth/password-reset/request", {
    email: account.email,
  });
  const unknown = await writeApi(page.request, "/auth/password-reset/request", {
    email: `unknown-${randomUUID()}@example.test`,
  });
  expect(known.status()).toBe(202);
  expect(unknown.status()).toBe(202);
  expect(await known.text()).toBe(await unknown.text());
});
