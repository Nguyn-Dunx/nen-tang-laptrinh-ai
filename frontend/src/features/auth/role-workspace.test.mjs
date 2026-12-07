import assert from "node:assert/strict";
import { test } from "node:test";
import { signedInDestination } from "./role-workspace.ts";

test("each server role opens its own workspace after sign in", () => {
  assert.equal(signedInDestination("LEARNER", null), "/dashboard");
  assert.equal(signedInDestination("AUTHOR", null), "/author");
  assert.equal(signedInDestination("ADMIN", null), "/admin/courses");
});

test("sign in preserves an allowed lesson or exercise link", () => {
  const exercise = "/exercises/7?course=python&lesson=if";
  assert.equal(signedInDestination("LEARNER", exercise), exercise);
  assert.equal(
    signedInDestination("AUTHOR", "/courses/python"),
    "/courses/python",
  );
});

test("unauthorized workspace destinations and invalid return links fall back to the role home", () => {
  assert.equal(signedInDestination("AUTHOR", "/admin/courses"), "/author");
  assert.equal(signedInDestination("LEARNER", "/author"), "/dashboard");
  assert.equal(
    signedInDestination("AUTHOR", "https://example.test/"),
    "/author",
  );
  assert.equal(signedInDestination("ADMIN", "/login/"), "/admin/courses");
});
