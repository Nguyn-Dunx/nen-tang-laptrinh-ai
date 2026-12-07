"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BookOpen, Play } from "lucide-react";
import Link from "next/link";
import { useAuth } from "@/features/auth/use-auth";
import { ErrorState, LoadingState } from "@/components/feedback";
import { lessonPath } from "@/lib/catalog";
import { learningQueries } from "./learning-api";

export function ContinueLearning({
  showEmpty = false,
}: {
  showEmpty?: boolean;
}) {
  const { user } = useAuth();
  const query = useQuery(learningQueries.continue(user?.id));
  if (!user) return null;
  if (query.isPending)
    return showEmpty ? (
      <LoadingState label="Đang tìm bài học tiếp theo…" />
    ) : null;
  if (query.isError)
    return (
      <ErrorState error={query.error} retry={() => void query.refetch()} />
    );
  const item = query.data.item;
  if (!item)
    return showEmpty ? (
      <section className="continue-card">
        <span className="continue-icon">
          <BookOpen size={28} />
        </span>
        <div>
          <h2>Chưa có bài học để tiếp tục</h2>
          <p>Mở một khóa học để bắt đầu hoặc ôn lại nội dung đã hoàn thành.</p>
        </div>
        <Link className="button button-primary" href="/courses">
          Khám phá khóa học <ArrowRight size={17} />
        </Link>
      </section>
    ) : null;
  return (
    <section className="continue-card" aria-label="Tiếp tục học">
      <span className="continue-icon">
        <Play size={25} />
      </span>
      <h2>{item.title}</h2>
      <Link
        className="button button-primary"
        href={lessonPath(item.courseSlug, item.lessonSlug)}
      >
        Tiếp tục bài học <ArrowRight size={17} />
      </Link>
    </section>
  );
}
