import test from "node:test";
import assert from "node:assert/strict";
import { snippetForTutor } from "./snippet.ts";
test("Tutor snapshot removes common credentials, emails and key blocks", () => {
  assert.equal(
    snippetForTutor(
      "password = 'demo'\nAuthorization: Bearer demo\nmail = 'user@example.org'\n-----BEGIN PRIVATE KEY-----\nexample\n-----END PRIVATE KEY-----",
    ),
    "[redacted]\n[redacted]\nmail = '[email]'\n[redacted]",
  );
});
test("Tutor snapshot counts code points and preserves line breaks", () => {
  assert.equal(
    snippetForTutor("a\r\n" + "🌱".repeat(700)),
    "a\n" + "🌱".repeat(598),
  );
});
