import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { api, password, register } from "./api-session.mjs";
import { checkSandbox } from "./sandbox-checks.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const frontend = fileURLToPath(new URL("../../frontend/", import.meta.url));
const project = `codelearn-e2e-${randomUUID().slice(0, 8)}`;
const adminEmail = "admin-e2e@example.test";
const env = {
  ...process.env,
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
};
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

function run(file, parameters, cwd = root) {
  const result = spawnSync(file, parameters, { cwd, env, stdio: "inherit" });
  if (result.error) throw result.error;
  assert.equal(
    result.status,
    0,
    `Failed: ${file} ${parameters.slice(0, 2).join(" ")}`,
  );
}

const compose = (...parameters) => run("docker", [...args, ...parameters]);

async function waitForApi() {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    const response = await fetch(api + "/actuator/health/readiness", {
      signal: AbortSignal.timeout(1500),
    }).catch(() => null);
    if (response?.ok && (await response.json()).status === "UP") return;
    await delay(400);
  }
  throw new Error("API readiness timed out");
}

try {
  compose("up", "-d", "--build", "--wait", "backend", "judge0-stub");
  await waitForApi();
  compose("up", "-d", "worker");
  await register(adminEmail);
  compose(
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
    "UPDATE account SET role = 'ADMIN' WHERE email = 'admin-e2e@example.test'",
  );
  run(
    process.execPath,
    ["node_modules/@playwright/test/cli.js", "test"],
    frontend,
  );
  await checkSandbox(compose, env.E2E_METRICS_TOKEN);
} catch (error) {
  await Promise.resolve()
    .then(() => compose("logs", "--tail", "20", "backend", "worker"))
    .catch(() => {});
  throw error;
} finally {
  compose("down", "--volumes", "--remove-orphans");
  spawnSync("docker", ["image", "rm", env.E2E_BACKEND_IMAGE], {
    cwd: root,
    env,
    stdio: "ignore",
  });
}
