import assert from "node:assert/strict";
import test from "node:test";
import { diffMarkdown } from "./line-diff.ts";

test("reports additions, removals, and line numbers", () => {
  const result = diffMarkdown("one\ntwo\nthree", "one\nnew\nthree\nfour");
  assert.equal(result.added, 2);
  assert.equal(result.removed, 1);
  assert.deepEqual(
    result.hunks.flatMap((hunk) => hunk.lines.map((line) => line.kind)),
    ["same", "del", "add", "same", "add"],
  );
});

test("normalizes CRLF and keeps trailing whitespace as a change", () => {
  assert.deepEqual(diffMarkdown("one\r\ntwo", "one\ntwo").added, 0);
  const result = diffMarkdown("one ", "one");
  assert.equal(result.added, 1);
  assert.equal(result.removed, 1);
});

test("collapses long unchanged regions while retaining expandable lines", () => {
  const oldText = Array.from({ length: 20 }, (_, index) => `line ${index}`).join("\n");
  const result = diffMarkdown(oldText, oldText.replace("line 10", "changed"));
  const collapsed = result.hunks.find((hunk) => hunk.collapsed);
  assert.ok(collapsed);
  assert.equal(collapsed.collapsed, 4);
  assert.equal(collapsed.hiddenLines.length, 4);
});

test("handles 5,000 lines with 50 small changes", () => {
  const oldLines = Array.from({ length: 5000 }, (_, index) => `line ${index}`);
  const newLines = [...oldLines];
  for (let index = 50; index < 5000; index += 100) newLines[index] += " updated";
  const start = performance.now();
  const result = diffMarkdown(oldLines.join("\n"), newLines.join("\n"));
  assert.equal(result.added, 50);
  assert.equal(result.removed, 50);
  assert.ok(performance.now() - start <= 200);
});
