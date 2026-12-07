"use client";

import { useQuery } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { useAuth } from "@/features/auth/use-auth";
import { getErrorMessage } from "@/lib/api/client";
import { learningQueries } from "./learning-api";

export function CourseProgress({
  courseSlug,
  compact = false,
}: {
  courseSlug: string;
  compact?: boolean;
}) {
  const { user } = useAuth();
  const progress = useQuery(learningQueries.course(user?.id, courseSlug));
  if (!user) return null;
  if (progress.isPending)
    return (
      <p className="progress-loading" role="status">
        Đang tải tiến độ…
      </p>
    );
  if (progress.isError)
    return (
      <div className="progress-error" role="alert">
        <span>
          {getErrorMessage(progress.error, "Chưa cập nhật được tiến độ.")}
        </span>
        <button
          type="button"
          className="icon-button"
          aria-label="Tải lại tiến độ"
          onClick={() => void progress.refetch()}
        >
          <RefreshCw size={15} />
        </button>
      </div>
    );
  return (
    <div className={`learning-progress ${compact ? "is-compact" : ""}`}>
      <div className="learning-progress-label">
        <span>
          {progress.data.completedLessons}/{progress.data.totalLessons} bài hoàn
          thành
        </span>
        <strong>{progress.data.percent}%</strong>
      </div>
      <progress
        value={progress.data.percent}
        max={100}
        aria-label={`Tiến độ khóa học ${progress.data.percent}%`}
      />
    </div>
  );
}
