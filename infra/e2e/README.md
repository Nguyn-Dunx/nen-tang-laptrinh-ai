# Integrated frontend checks

Run `npm run e2e` from `frontend/` with Docker Desktop running. The harness builds
the current backend, starts isolated PostgreSQL, Redis, SMTP and grading fixtures,
provisions an admin and an author, runs Playwright against a Next.js production
build, checks submission-quota UI reset and guest behavior, then checks 30
concurrent submissions and recovery after restarting Redis and the worker. It
removes its containers, volumes and image afterwards. Existing
development services are not stopped.

Required free loopback ports: frontend `13000`, API `18089`, limited API
`18090`, PostgreSQL `15449`, Redis `16399` and Mailpit `18025`. Playwright needs its
Chromium browser installed (`npx playwright install chromium`). Results and failure
traces go to `.local/frontend-e2e-results/`, preserving `frontend/test-results/`.
Next.js uses `frontend/.next-e2e/` independently of the normal development build.

The test image adds `fixtures/E2eTutorConfiguration.java` under the `e2e` Spring
profile. It supplies a deterministic Tutor provider while retaining the actual
backend authentication, verification gate, course/exercise context, grading history,
rate limits, daily reservation/refund and HTTP error handling. The second API
uses the built-in disabled settings for Tutor and submission intake. Mailpit receives
the account emails over SMTP. Acceptance for the external OpenAI adapter, hosted
SMTP and real Judge0 execution takes place on staging.

The Tutor fixture returns a provider failure only when a question contains
`[fixture:provider-unavailable]`. Quotas are deliberately small (2 requests/minute,
3 successful hints/account/day) so recovery paths are reproducible. Tests adjust
only their own account's minute keys or token/session rows in the isolated fixture
project. The sandbox wait test holds one submission at `QUEUED` using Playwright
and advances the browser clock by 91 seconds. It fetches the real grading result
after the learner resumes tracking.

For investigation, set `E2E_KEEP_RUNNING=1` before running the harness. For backend
preparation without starting tests, set `E2E_PREPARE_ONLY=1`. Both leave the isolated
stack running and write its project, fixture-only environment and Compose arguments
to the ignored `.local/frontend-e2e-runtime.json`. Use those exact arguments followed
by `down --volumes --remove-orphans` to remove only that fixture project. This file
contains no environment variables inherited from the host.
