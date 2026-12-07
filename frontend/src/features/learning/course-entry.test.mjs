import assert from "node:assert/strict";
import { test } from "node:test";
import { courseEntry } from "./course-entry.ts";

const lessons = [{ slug: "first" }, { slug: "second" }, { slug: "third" }];

test("course resume chooses the learner's most recently visited incomplete lesson", () => {
  const progress = {
    lessons: [
      {
        lessonSlug: "first",
        status: "COMPLETED",
        lastViewedAt: "2026-12-04T09:00:00Z",
      },
      {
        lessonSlug: "second",
        status: "IN_PROGRESS",
        lastViewedAt: "2026-12-03T09:00:00Z",
      },
      {
        lessonSlug: "third",
        status: "IN_PROGRESS",
        lastViewedAt: "2026-12-04T08:00:00Z",
      },
    ],
  };
  const result = courseEntry(lessons, progress);
  assert.equal(result.lesson.slug, "third");
  assert.equal(result.label, "Tiếp tục khóa học");
});

test("start and review use the published order even after course completion", () => {
  assert.equal(courseEntry(lessons).label, "Bắt đầu bài đầu tiên");
  const completed = {
    lessons: lessons.map(({ slug }) => ({
      lessonSlug: slug,
      status: "COMPLETED",
    })),
  };
  const result = courseEntry(lessons, completed);
  assert.equal(result.lesson.slug, "first");
  assert.equal(result.label, "Ôn lại khóa học");
});
