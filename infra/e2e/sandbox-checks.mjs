import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import { api, ApiSession, register } from "./api-session.mjs";
import { verifySession } from "./mailpit.mjs";

const solution = 'print("PASS" if int(input()) >= 5 else "RETRY")';
const cases = [
  [solution, "ACCEPTED"],
  ['print("fixture-wrong")', "WRONG_ANSWER"],
  ['print("fixture-time")', "TIME_LIMIT"],
  ['print("fixture-memory")', "MEMORY_LIMIT"],
  ['print("fixture-runtime")', "RUNTIME_ERROR"],
  ['print("fixture-compile")', "COMPILE_ERROR"],
];

async function submit(session, exercise, sourceCode) {
  const response = await session.write(
    `/api/v1/exercises/${exercise}/submissions`,
    {
      language: "python",
      source_code: sourceCode,
    },
  );
  assert.equal(
    response.status,
    202,
    "Submission must be persisted before acknowledging it",
  );
  return response.value.submission_id;
}

async function poll(session, id) {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    const result = await session.request(`/api/v1/submissions/${id}`);
    assert.equal(result.status, 200);
    if (["DONE", "FAILED"].includes(result.value.status)) return result.value;
    await delay(250);
  }
  throw new Error(`Timed out polling submission ${id}`);
}

export async function checkSandbox(compose, metricsToken) {
  console.log(
    "Sandbox: preparing 30 learner sessions for the submission check.",
  );
  const catalog = await new ApiSession().request(
    "/api/v1/courses/python-co-ban/lessons/dieu-kien/exercises",
  );
  assert.equal(catalog.status, 200);
  const exercise = catalog.value[0].id;
  const sessions = await Promise.all(
    Array.from({ length: 30 }, async (_, i) => {
      const email = `load-${i}@example.test`;
      const session = await register(email);
      await verifySession(session, email);
      return session;
    }),
  );
  const submissions = await Promise.all(
    sessions.map((session, index) =>
      submit(session, exercise, cases[index % cases.length][0]),
    ),
  );
  assert.equal(new Set(submissions).size, 30);
  await Promise.all(
    submissions.map(async (id, index) => {
      const result = await poll(sessions[index], id);
      assert.equal(result.status, "DONE");
      assert.equal(result.verdict, cases[index % cases.length][1]);
      for (const item of result.tests.filter((test) => !test.public)) {
        assert.equal(typeof item.passed, "boolean");
        for (const field of [
          "stdin",
          "expected_output",
          "actual_output",
          "verdict",
          "time_ms",
          "memory_kb",
        ]) {
          assert.equal(item[field], null);
        }
      }
      if (result.verdict === "ACCEPTED") {
        assert.equal(result.score, 100);
        const hidden = result.tests.find((item) => !item.public);
        assert.ok(hidden?.passed);
      }
    }),
  );
  assert.equal(
    (await sessions[1].request(`/api/v1/submissions/${submissions[0]}`)).status,
    404,
  );
  console.log(
    "Sandbox: 30 simultaneous submissions, distinct IDs, six verdicts and hidden-case redaction passed.",
  );

  await compose("stop", "worker");
  const recoveryId = await submit(sessions[0], exercise, solution);
  const resultUrl = `/api/v1/submissions/${recoveryId}`;
  assert.equal((await sessions[0].request(resultUrl)).value.status, "QUEUED");
  const denied = await fetch(api + resultUrl + "/events", {
    headers: { Cookie: sessions[1].cookie, Accept: "text/event-stream" },
    signal: AbortSignal.timeout(5_000),
  });
  assert.equal(denied.status, 404);
  const eventStream = await fetch(api + resultUrl + "/events", {
    headers: { Cookie: sessions[0].cookie, Accept: "text/event-stream" },
    signal: AbortSignal.timeout(60_000),
  });
  assert.equal(eventStream.status, 200);
  assert.match(eventStream.headers.get("content-type"), /^text\/event-stream/);
  const eventText = eventStream.text();
  const scrape = await fetch(api + "/actuator/prometheus", {
    headers: { Authorization: `Bearer ${metricsToken}` },
  });
  assert.equal(scrape.status, 200);
  assert.match(
    await scrape.text(),
    /codelearn_sandbox_submissions\{state="queued"\} 1\.0/,
  );
  assert.equal((await fetch(api + "/actuator/prometheus")).status, 403);

  await compose(
    "exec",
    "-T",
    "redis",
    "sh",
    "-c",
    'REDISCLI_AUTH="$REDIS_PASSWORD" redis-cli DEL sandbox:submissions',
  );
  await compose("restart", "redis");
  await compose("up", "-d", "--wait", "redis");
  await compose("up", "-d", "worker");
  const recovered = await poll(sessions[0], recoveryId);
  assert.equal(recovered.verdict, "ACCEPTED");
  const events = await eventText;
  assert.match(events, /"status":"QUEUED"/);
  assert.match(events, /"status":"DONE"/);
  assert.doesNotMatch(events, /expected_output|actual_output|source_code/);
  console.log(
    "Sandbox: queued submission recovered from PostgreSQL after Redis and worker restart.",
  );
}
