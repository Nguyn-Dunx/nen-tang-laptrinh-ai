import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { expect, type APIRequestContext, type Page } from "@playwright/test";

export const testPassword = "e2e-only-password-long";
export const pilotCourse = "python-co-ban";
export const pilotLesson = "/courses/python-co-ban/lessons/dieu-kien";

export async function writeApi(
  request: APIRequestContext,
  path: string,
  data?: unknown,
  method: "POST" | "PUT" = "POST",
) {
  const response = await request.get("/api/v1/auth/csrf");
  expect(response.ok()).toBeTruthy();
  const csrf = await response.json();
  return request.fetch(`/api/v1${path}`, {
    method,
    headers: { [csrf.headerName]: csrf.token },
    ...(data === undefined ? {} : { data }),
  });
}

export async function registerLearner(page: Page, verified = false) {
  const email = `fe-pilot-${randomUUID()}@example.test`;
  const registration = await writeApi(page.request, "/auth/register", {
    email,
    password: testPassword,
  });
  expect(registration.status()).toBe(201);
  const account: { id: number; email: string; emailVerified: boolean } =
    await registration.json();
  if (verified) await verifyLearner(page.request, email);
  return account;
}

export async function mailLink(email: string, pathname: string) {
  let link: string | undefined;
  await expect(async () => {
    const inboxResponse = await fetch("http://127.0.0.1:18025/api/v1/messages");
    expect(inboxResponse.ok).toBeTruthy();
    const inbox: {
      messages: { ID: string; To: { Address: string }[] }[];
    } = await inboxResponse.json();
    for (const message of inbox.messages) {
      if (!message.To.some((to) => to.Address === email)) continue;
      const detail: { Text: string } = await fetch(
        `http://127.0.0.1:18025/api/v1/message/${message.ID}`,
      ).then((response) => response.json());
      link = detail.Text.match(/http:\/\/127\.0\.0\.1:13000\/[^\s]+/g)?.find(
        (value) => new URL(value).pathname === pathname,
      );
      if (link) break;
    }
    expect(link).toBeDefined();
  }).toPass({ timeout: 15_000 });
  return link!;
}

export async function verifyLearner(request: APIRequestContext, email: string) {
  expect(
    (await writeApi(request, "/auth/email-verification/request")).status(),
  ).toBe(202);
  const url = new URL(await mailLink(email, "/verify-email"));
  const token = new URLSearchParams(url.hash.slice(1)).get("token");
  expect(
    (
      await writeApi(request, "/auth/email-verification/confirm", {
        token,
      })
    ).status(),
  ).toBe(204);
}

export async function fillCredentials(
  page: Page,
  email: string,
  password: string,
) {
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Mật khẩu", { exact: true }).fill(password);
}

function fixtureContainer(service: "postgres" | "redis") {
  const project = process.env.E2E_COMPOSE_PROJECT;
  if (!project || !/^codelearn-e2e-[a-f0-9]{8}$/.test(project)) {
    throw new Error("This operation requires the isolated E2E fixture project");
  }
  return `${project}-${service}-1`;
}

export function fixtureSql(sql: string) {
  execFileSync(
    "docker",
    [
      "exec",
      "-i",
      fixtureContainer("postgres"),
      "psql",
      "-v",
      "ON_ERROR_STOP=1",
      "-U",
      "codelearn_e2e",
      "-d",
      "codelearn_e2e",
      "-c",
      sql,
    ],
    { stdio: "pipe" },
  );
}

export function resetTutorMinute(accountId: number) {
  if (!Number.isSafeInteger(accountId) || accountId <= 0) {
    throw new Error("Invalid fixture account ID");
  }
  execFileSync(
    "docker",
    [
      "exec",
      "-e",
      "REDISCLI_AUTH=e2e-redis-fixture-only",
      fixtureContainer("redis"),
      "redis-cli",
      "EVAL",
      "for _, key in ipairs(redis.call('KEYS', ARGV[1])) do redis.call('DEL', key) end return 1",
      "0",
      `tutor:rate:${accountId}:*`,
    ],
    { stdio: "pipe" },
  );
}
