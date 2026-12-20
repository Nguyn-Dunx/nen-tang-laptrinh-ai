"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ErrorState } from "@/components/feedback";
import { learningKeys } from "@/features/learning/learning-api";
import { submissionLabel } from "@/features/sandbox/submission-status";
import { api } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import { exercisePath, lessonPath } from "@/lib/catalog";
import styles from "./practice-review.module.css";

type Review = components["schemas"]["PracticeReview"];

export function PracticeReview({ userId }: { userId: number }) {
  const [page, setPage] = useState(0);
  const review = useQuery({
    queryKey: [...learningKeys.account(userId), "practice-review", page],
    queryFn: ({ signal }) =>
      api.get<Review>(`/me/learning/practice-review?page=${page}`, { signal }),
    staleTime: 0,
    gcTime: 0,
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: true,
  });
  const data = review.data;
  return (
    <section className={styles.panel} aria-labelledby="practice-review">
      <div className={styles.heading}>
        <h2 id="practice-review">Bài cần ôn</h2>
        {data && !review.isError && data.solved + data.needsReview > 0 && (
          <span className={styles.summary} role="status">
            <CheckCircle2 size={16} aria-hidden />
            Đã đạt {data.solved}/{data.solved + data.needsReview} bài đã chấm
          </span>
        )}
      </div>
      {review.isError ? (
        <ErrorState error={review.error} retry={() => void review.refetch()} />
      ) : !data ? (
        <p role="status">Đang tải kết quả luyện tập…</p>
      ) : !data.needsReview ? (
        <div className={styles.empty}>
          <p>
            {data.solved
              ? "Bạn đã đạt tất cả bài tập đã chấm. Thử sức với bài mới nhé!"
              : "Sau khi chấm, những bài bạn chưa đạt sẽ xuất hiện ở đây."}
          </p>
          <Link href="/practice" className="text-link">
            Chọn bài tập <ArrowRight size={16} aria-hidden />
          </Link>
        </div>
      ) : (
        <>
          <p>
            {data.needsReview} bài chưa đạt, xếp theo lần nộp đã chấm gần nhất.
          </p>
          <ul className={styles.list}>
            {data.items.map((item) => (
              <li key={item.exerciseId}>
                <div className={styles.details}>
                  <h3>{item.title}</h3>
                  <Link
                    className={styles.lesson}
                    href={lessonPath(item.courseSlug, item.lessonSlug)}
                  >
                    <BookOpen size={15} aria-hidden />
                    Ôn lại bài học · {item.lessonTitle}
                  </Link>
                </div>
                <div className={styles.verdict}>
                  <strong>{submissionLabel("DONE", item.lastVerdict)}</strong>
                  <span>{item.attempts} lượt đã chấm</span>
                </div>
                <Link
                  className="button button-secondary"
                  aria-label={`Làm lại ${item.title}`}
                  href={exercisePath(
                    item.exerciseId,
                    item.courseSlug,
                    item.lessonSlug,
                  )}
                >
                  <RotateCcw size={15} aria-hidden /> Làm lại
                </Link>
              </li>
            ))}
          </ul>
          {data.needsReview > data.size && (
            <nav aria-label="Phân trang bài cần ôn" className={styles.pages}>
              <button
                type="button"
                className="icon-button"
                aria-label="Trang bài cần ôn trước"
                disabled={data.page === 0 || review.isFetching}
                onClick={() => setPage(data.page - 1)}
              >
                <ChevronLeft size={18} aria-hidden />
              </button>
              <span role="status">
                Trang {data.page + 1} /{" "}
                {Math.ceil(data.needsReview / data.size)}
              </span>
              <button
                type="button"
                className="icon-button"
                aria-label="Trang bài cần ôn sau"
                disabled={
                  (data.page + 1) * data.size >= data.needsReview ||
                  review.isFetching
                }
                onClick={() => setPage(data.page + 1)}
              >
                <ChevronRight size={18} aria-hidden />
              </button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}
