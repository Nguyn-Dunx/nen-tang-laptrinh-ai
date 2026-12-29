import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdir, writeFile } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { api, ApiSession, password, register } from "./api-session.mjs";
import { checkSandbox } from "./sandbox-checks.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const frontend = fileURLToPath(new URL("../../frontend/", import.meta.url));
const project = `codelearn-e2e-${randomUUID().slice(0, 8)}`;
const adminEmail = "admin-e2e@example.test";
const authorEmail = "author-e2e@example.test";
const secondAuthorEmail = "author-other-e2e@example.test";
const prepareOnly = process.env.E2E_PREPARE_ONLY === "1";
const keepRunning = prepareOnly || process.env.E2E_KEEP_RUNNING === "1";
const fixtureEnv = {
  COMPOSE_PROJECT_NAME: project,
  DB_NAME: "codelearn_e2e",
  DB_USER: "codelearn_e2e",
  DB_PASSWORD: "e2e-postgres-fixture-only",
  DB_PORT: "15449",
  REDIS_PASSWORD: "e2e-redis-fixture-only",
  REDIS_PORT: "16399",
  SERVER_PORT: "18089",
  FRONTEND_ORIGINS: "http://127.0.0.1:13000",
  E2E_BACKEND_IMAGE: `${project}:qa`,
  E2E_METRICS_TOKEN: randomUUID(),
  E2E_ADMIN_EMAIL: adminEmail,
  E2E_ADMIN_PASSWORD: password,
  E2E_AUTHOR_EMAIL: authorEmail,
  E2E_SECOND_AUTHOR_EMAIL: secondAuthorEmail,
  E2E_COMPOSE_PROJECT: project,
};
const env = { ...process.env, ...fixtureEnv };
const args = [
  "compose",
  "--env-file",
  ".env.example",
  "-f",
  "infra/docker-compose.dev.yml",
  "-f",
  "infra/docker-compose.e2e.yml",
  "-p",
  project,
  "--profile",
  "app",
  "--profile",
  "e2e",
];

async function run(file, parameters, cwd = root) {
  const child = spawn(file, parameters, { cwd, env, stdio: "inherit" });
  const [status, signal] = await once(child, "exit");
  assert.equal(
    status,
    0,
    `Failed: ${file} ${parameters.slice(0, 2).join(" ")} (${signal || `exit ${status}`})`,
  );
}

const compose = (...parameters) => run("docker", [...args, ...parameters]);

async function waitForApi(baseUrl = api) {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    const response = await fetch(baseUrl + "/actuator/health/readiness", {
      signal: AbortSignal.timeout(1500),
    }).catch(() => null);
    if (response?.ok && (await response.json()).status === "UP") return;
    await delay(400);
  }
  throw new Error("API readiness timed out");
}

async function checkTutorKeyPersistence() {
  const session = new ApiSession();
  const endpoint = "/api/v1/admin/settings/tutor";
  const login = await session.write("/api/v1/auth/login", {
    email: adminEmail,
    password,
  });
  assert.equal(login.status, 204);
  const current = await session.request(endpoint);
  assert.equal(current.status, 200);
  assert.equal(current.value.keyProtection, "READY");
  const update = {
    enabled: false,
    provider: "OPENAI",
    apiBaseUrl: "https://api.openai.com/v1",
    model: "fixture",
    systemPrompt: "Test only",
    maxPerMinute: 2,
    maxPerUserDay: 3,
    maxTotalPerDay: 200,
    maxOutputTokens: 512,
    requestTimeoutSeconds: 15,
    tier2Threshold: 2,
    tier3Threshold: 4,
    solutionUnlockThreshold: 6,
  };
  const saved = await session.write(
    endpoint,
    { ...update, apiKey: randomUUID() },
    "PUT",
  );
  assert.equal(saved.status, 200, saved.value?.code);
  assert.equal(saved.value.keyProtection, "ENCRYPTED");
  await compose("up", "-d", "--no-deps", "--force-recreate", "backend");
  await waitForApi();
  const loaded = await session.request(endpoint);
  assert.equal(loaded.status, 200);
  assert.equal(loaded.value.keyProtection, "ENCRYPTED");
  assert.equal(loaded.value.apiKeyMasked, saved.value.apiKeyMasked);
  const cleared = await session.write(
    endpoint,
    { ...update, clearApiKey: true },
    "PUT",
  );
  assert.equal(cleared.status, 200, cleared.value?.code);
  assert.equal(cleared.value.hasApiKey, false);
  console.log(
    "Tutor: encrypted credential survived backend replacement and was cleared.",
  );
}

try {
  await compose(
    "up",
    "-d",
    "--build",
    "--wait",
    "backend",
    "judge0-stub",
    "mailpit",
  );
  await waitForApi();
  await compose("up", "-d", "worker", "backend-limited");
  await waitForApi("http://127.0.0.1:18090");
  await Promise.all([
    register(adminEmail),
    register(authorEmail),
    register(secondAuthorEmail),
  ]);
  await compose(
    "exec",
    "-T",
    "postgres",
    "psql",
    "-v",
    "ON_ERROR_STOP=1",
    "-U",
    env.DB_USER,
    "-d",
    env.DB_NAME,
    "-c",
    "UPDATE account SET role = 'ADMIN' WHERE email = 'admin-e2e@example.test'; UPDATE account SET role = 'AUTHOR' WHERE email IN ('author-e2e@example.test', 'author-other-e2e@example.test')",
  );
  if (keepRunning) {
    await mkdir(new URL("../../.local/", import.meta.url), { recursive: true });
    await writeFile(
      new URL("../../.local/frontend-e2e-runtime.json", import.meta.url),
      JSON.stringify({ project, env: fixtureEnv, composeArgs: args }, null, 2),
    );
  }
  if (!prepareOnly) {
    await run(
      process.execPath,
      ["node_modules/@playwright/test/cli.js", "test"],
      frontend,
    );
    await checkSandbox(compose, env.E2E_METRICS_TOKEN);
    if (!keepRunning) await checkTutorKeyPersistence();
  }
} catch (error) {
  await compose("logs", "--tail", "20", "backend", "worker").catch(() => {});
  throw error;
} finally {
  if (keepRunning) {
    console.log(
      "Isolated E2E services retained. Runtime state is in .local/frontend-e2e-runtime.json.",
    );
  } else {
    await compose("down", "--volumes", "--remove-orphans");
    await run("docker", ["image", "rm", env.E2E_BACKEND_IMAGE]).catch(() => {});
  }
}
