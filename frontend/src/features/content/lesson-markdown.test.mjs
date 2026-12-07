import assert from "node:assert/strict";
import { test } from "node:test";
import {
  lessonMarkdownDownload,
  readLessonMarkdown,
} from "./lesson-markdown.ts";

test("an exported Vietnamese lesson preserves its title and content when imported", async () => {
  const original = {
    title: "Đọc vòng lặp",
    bodyMarkdown: "## Mục tiêu\n\n```python\nprint('Chào')\n```\n",
  };
  const exported = lessonMarkdownDownload(original);
  assert.equal(exported.name, "doc-vong-lap.md");
  assert.deepEqual(
    await readLessonMarkdown(new File([exported.text], exported.name)),
    original,
  );
});

test("import refuses empty or non-UTF-8 files before editing a draft", async () => {
  await assert.rejects(
    readLessonMarkdown(new File(["# Chưa có bài\n\n"], "blank.md")),
    /Nhập nội dung/,
  );
  await assert.rejects(
    readLessonMarkdown(
      new File([new Uint8Array([0xff, 0xfe, 0x00])], "binary.md"),
    ),
    /UTF-8/,
  );
});
