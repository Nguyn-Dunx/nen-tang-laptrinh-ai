import type { CourseProgress, LessonSummary } from "@/lib/api/types";

export function courseEntry(
  lessons: LessonSummary[],
  progress?: CourseProgress,
) {
  const bySlug = new Map(
    progress?.lessons.map((lesson) => [lesson.lessonSlug, lesson]),
  );
  const remaining = lessons.filter(
    (lesson) => bySlug.get(lesson.slug)?.status !== "COMPLETED",
  );
  const current = remaining
    .filter((lesson) => bySlug.get(lesson.slug)?.status === "IN_PROGRESS")
    .sort((a, b) => {
      const viewed = (slug: string) =>
        Date.parse(bySlug.get(slug)?.lastViewedAt ?? "") || 0;
      return viewed(b.slug) - viewed(a.slug);
    })[0];
  const started = lessons.some((lesson) => {
    const status = bySlug.get(lesson.slug)?.status;
    return status === "IN_PROGRESS" || status === "COMPLETED";
  });

  return {
    lesson: current ?? remaining[0] ?? lessons[0],
    label:
      remaining.length === 0
        ? "Ôn lại khóa học"
        : started
          ? "Tiếp tục khóa học"
          : "Bắt đầu bài đầu tiên",
    bySlug,
  };
}
