import type { components } from "@/lib/api/schema";
type Types = components["schemas"];
export type Draft = Types["CareerDraft"];
export type Doc = Types["CareerDocument"];
export type Stage = Types["CareerStep"];
export type Skill = Types["CareerSkillInput"];
export type Resource = Types["CareerResource"];
export type Version = Types["CareerVersion"];
export type Operation = "SAVE" | "PUBLISH" | "ARCHIVE" | "RESTORE";
export function blankSkill(): Skill {
  return {
    title: "",
    description: "",
    mandatory: true,
    needsQuiz: false,
    lessonId: null,
    exerciseId: null,
  };
}
export function fresh(position: number): Draft {
  return {
    slug: "",
    revision: 0,
    live: null,
    archived: false,
    document: {
      name: "",
      summary: "",
      position,
      cover: "code",
      questions: [],
      stages: [
        ["fresher", "Fresher", "0 – 1 năm"],
        ["junior", "Junior", "1 – 2,5 năm"],
        ["middle", "Middle", "2,5 – 4,5 năm"],
        ["senior", "Senior", "4,5+ năm"],
      ].map(([level, label, experience]) => ({
        level,
        label,
        experience,
        title: "",
        goal: "",
        project: "",
        checks: ["", ""],
        labId: null,
        skills: [],
      })),
    },
  };
}
export function problems(doc: Doc, resources: Resource[]) {
  const issues: string[] = [];
  const lessons = new Map(resources.map((r) => [r.id, r]));
  const labs = new Set(
    resources.flatMap((r) => (r.exerciseId ? [r.exerciseId] : [])),
  );
  const used = new Set<number>(),
    tasks = new Set<number>();
  const checkLab = (id: number | null, where: string) => {
    if (!id) return;
    if (!labs.has(id)) issues.push(where + " · Bài tập không khả dụng.");
    else if (tasks.has(id))
      issues.push(where + " · Bài tập đã được sử dụng trong lộ trình.");
    tasks.add(id);
  };
  if (!doc.name.trim() || !doc.summary.trim())
    issues.push("Thông tin · Nhập tên và mô tả.");
  if (new Set(doc.stages.map((s) => s.label.trim())).size !== 4)
    issues.push("Tên các bậc phải khác nhau.");
  for (const stage of doc.stages) {
    const title = stage.label || stage.level;
    if (
      [
        stage.label,
        stage.title,
        stage.experience,
        stage.goal,
        stage.project,
        ...stage.checks,
      ].some((t) => !t.trim())
    )
      issues.push(title + " · Điền đủ thông tin bậc, dự án và hai tiêu chí.");
    if (!stage.skills.some((k) => k.mandatory))
      issues.push(title + " · Cần ít nhất một kỹ năng bắt buộc.");
    checkLab(stage.labId, title);
    stage.skills.forEach((k, i) => {
      const where = title + " · " + (k.title || "Kỹ năng " + (i + 1));
      const lesson = lessons.get(k.lessonId ?? 0);
      if (!k.title.trim() || !k.description.trim())
        issues.push(where + " · Thiếu tên hoặc mô tả.");
      if (!lesson) issues.push(where + " · Chọn bài học đã xuất bản.");
      else if (used.has(lesson.id))
        issues.push(where + " · Bài học đã dùng trong lộ trình.");
      else if (k.needsQuiz && !lesson.quiz)
        issues.push(where + " · Bài chưa có quiz.");
      if (lesson) used.add(lesson.id);
      checkLab(k.exerciseId, where);
    });
  }
  if (doc.questions.length < 3) issues.push("Đầu vào · Cần ít nhất 3 câu hỏi.");
  if (
    new Set(doc.questions.map((q) => q.prompt.trim())).size !==
    doc.questions.length
  )
    issues.push("Đầu vào · Có câu hỏi trùng.");
  doc.questions.forEach((q, i) => {
    if (
      !q.prompt.trim() ||
      q.choices.some((c) => !c.trim()) ||
      new Set(q.choices.map((c) => c.trim())).size !== q.choices.length ||
      !q.choices[q.answer]
    )
      issues.push(
        "Câu " +
          (i + 1) +
          " · Điền câu hỏi, đáp án khác nhau và chọn đáp án đúng.",
      );
  });
  return issues;
}
export function moved<T>(items: T[], from: number, to: number) {
  const next = items.slice();
  if (from >= 0 && from < items.length && to >= 0 && to < items.length)
    next.splice(to, 0, ...next.splice(from, 1));
  return next;
}
