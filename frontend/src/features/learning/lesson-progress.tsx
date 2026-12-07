"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  CheckCircle2,
  LoaderCircle,
  LogIn,
  RefreshCw,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { ErrorReference } from "@/components/error-reference";
import { useAuth } from "@/features/auth/use-auth";
import { getErrorMessage } from "@/lib/api/client";
import { lessonPath } from "@/lib/catalog";
import {
  learningKeys,
  learningQueries,
  recordLessonProgress,
} from "./learning-api";
import type { UpdateProgress } from "@/lib/api/types";

export function LessonProgress({
  courseSlug,
  lessonSlug,
}: {
  courseSlug: string;
  lessonSlug: string;
}) {
  const { user, isPending } = useAuth();
  const queryClient = useQueryClient();
  const progress = useQuery(learningQueries.course(user?.id, courseSlug));
  const opened = useRef<string | null>(null);
  const update = useMutation({
    mutationFn: (status: UpdateProgress["status"]) =>
      recordLessonProgress(courseSlug, lessonSlug, status),
    onSuccess: async () => {
      if (user)
        await queryClient.invalidateQueries({
          queryKey: learningKeys.account(user.id),
        });
    },
  });
  const { mutate } = update;
  useEffect(() => {
    if (!user) return;
    const key = `${user.id}/${courseSlug}/${lessonSlug}`;
    if (opened.current === key) return;
    opened.current = key;
    mutate("IN_PROGRESS");
  }, [user, courseSlug, lessonSlug, mutate]);

  if (isPending) return null;
  if (!user)
    return (
      <div className="lesson-progress-signin">
        <LogIn size={19} />
        <p>Đăng nhập để lưu tiến độ của bài học này.</p>
        <Link
          className="text-link"
          href={`/login?returnTo=${encodeURIComponent(lessonPath(courseSlug, lessonSlug))}`}
        >
          Đăng nhập
        </Link>
      </div>
    );
  const completed =
    progress.data?.lessons.find((lesson) => lesson.lessonSlug === lessonSlug)
      ?.status === "COMPLETED";
  return (
    <section
      className={`lesson-completion ${completed ? "is-complete" : ""}`}
      aria-label="Tiến độ bài học"
    >
      <div>
        {completed ? <CheckCircle2 size={23} /> : <Check size={23} />}
        <div>
          <h2>
            {completed ? "Bạn đã hoàn thành bài học này" : "Đã hiểu bài học?"}
          </h2>
          <p>
            {completed
              ? "Bạn có thể đọc lại bất cứ lúc nào hoặc tiếp tục bài kế tiếp."
              : "Đánh dấu hoàn thành khi bạn đã nắm được nội dung."}
          </p>
        </div>
      </div>
      <button
        className="button button-primary"
        disabled={completed || update.isPending || progress.isPending}
        onClick={() => mutate("COMPLETED")}
      >
        {update.isPending ? (
          <LoaderCircle size={16} className="spin" />
        ) : (
          <Check size={16} />
        )}
        {completed
          ? "Đã hoàn thành"
          : update.isPending
            ? "Đang lưu…"
            : "Hoàn thành bài học"}
      </button>
      {update.isError && (
        <div className="learning-save-error" role="alert">
          <p>
            {getErrorMessage(
              update.error,
              "Chưa lưu được tiến độ. Bài học vẫn có thể đọc tiếp.",
            )}
          </p>
          <button
            className="text-link"
            onClick={() => mutate(update.variables ?? "IN_PROGRESS")}
          >
            <RefreshCw size={14} />
            Lưu lại tiến độ
          </button>
          <ErrorReference error={update.error} />
        </div>
      )}
      {progress.isError && (
        <div className="learning-save-error" role="alert">
          <p>
            {getErrorMessage(progress.error, "Chưa đọc được tiến độ đã lưu.")}
          </p>
          <button className="text-link" onClick={() => void progress.refetch()}>
            Tải lại tiến độ
          </button>
        </div>
      )}
    </section>
  );
}
