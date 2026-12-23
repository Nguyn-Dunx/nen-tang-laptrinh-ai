"use client";

import { useQuery } from "@tanstack/react-query";
import { ErrorState, LoadingState } from "@/components/feedback";
import { api } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import { lessonPath } from "@/lib/catalog";
import styles from "./personal.module.css";

export function LessonSummary({
  courseSlug,
  lessonSlug,
  userId,
  markdown,
}: {
  courseSlug: string;
  lessonSlug: string;
  userId: number;
  markdown: string;
}) {
  const endpoint =
    "/me/learning" + lessonPath(courseSlug, lessonSlug) + "/quiz";
  const quiz = useQuery({
    queryKey: ["lesson-quiz", userId, endpoint],
    queryFn: ({ signal }) =>
      api.get<components["schemas"]["LessonQuiz"]>(endpoint, { signal }),
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    gcTime: 0,
  });
  const practice = useQuery({
    queryKey: ["learning", userId, "lesson-summary", courseSlug, lessonSlug],
    queryFn: ({ signal }) =>
      api.get<components["schemas"]["PracticeTotals"]>(
        "/me/learning/study/practice?" +
          new URLSearchParams({ courseSlug, lessonSlug }),
        { signal },
      ),
    gcTime: 0,
    staleTime: 0,
  });
  const lines = markdown.replace(/```[\s\S]*?```/g, "").split("\n");
  const concept =
    lines
      .find((l) => l.startsWith("**Mục tiêu**"))
      ?.replace(/^\*\*Mục tiêu\*\*\s*[·:]?\s*/, "") ||
    lines.find((l) => /^[\p{L}]/u.test(l.trim()));
  const result = quiz.data?.result;
  const totals = practice.data;
  return (
    <section className={styles.summary} aria-label="Tổng kết bài học">
      <h2>Tổng kết bài học</h2>
      {concept && <p>{concept.replace(/[`*]/g, "").slice(0, 350)}</p>}
      {quiz.isPending || practice.isPending ? (
        <LoadingState />
      ) : quiz.isError || practice.isError ? (
        <ErrorState
          error={quiz.error ?? practice.error}
          retry={() => {
            void quiz.refetch();
            void practice.refetch();
          }}
        />
      ) : (
        <div>
          {quiz.data?.quizId && (
            <a href="#quiz">
              {result
                ? "Quiz · " +
                  result.correctCount +
                  "/" +
                  quiz.data.questions.length +
                  " câu đúng"
                : "Chưa làm quiz"}{" "}
              <strong>
                {result?.correctCount === quiz.data.questions.length
                  ? "Xem lại"
                  : result
                    ? "Ôn câu sai"
                    : "Làm quiz"}
              </strong>
            </a>
          )}
          {totals && totals.exercises > 0 && (
            <a href="#bai-tap">
              Bài tập · Đạt {totals.solved}/{totals.exercises} · Đã chấm{" "}
              {totals.attempted}{" "}
              <strong>
                {totals.solved === totals.exercises
                  ? "Xem bài tập"
                  : "Luyện thêm"}
              </strong>
            </a>
          )}
        </div>
      )}
    </section>
  );
}
