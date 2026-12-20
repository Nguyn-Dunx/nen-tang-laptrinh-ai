"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  ArrowUpRight,
  BookmarkCheck,
  NotebookPen,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import { lessonPath } from "@/lib/catalog";
import styles from "./notebook.module.css";

type NotebookPage = components["schemas"]["NotebookPage"];

export function SavedLessons({ userId }: { userId: number }) {
  const [page, setPage] = useState(0);
  const query = useQuery({
    queryKey: ["saved-lessons", userId, page],
    queryFn: ({ signal }) =>
      api.get<NotebookPage>(`/me/learning/notebook?page=${page}`, { signal }),
    staleTime: 0,
    gcTime: 0,
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: true,
  });
  const data = query.data;
  return (
    <section className={styles.shelf} aria-labelledby="my-notebook">
      <div className={styles.header}>
        <h2 id="my-notebook">Sổ tay của tôi</h2>
        {data && data.totalElements > 0 && (
          <span>{data.totalElements} bài · Mới cập nhật trước</span>
        )}
      </div>
      {query.isError ? (
        <div className={styles.error} role="alert">
          Chưa tải được sổ tay.{" "}
          <button type="button" onClick={() => void query.refetch()}>
            Thử lại
          </button>
        </div>
      ) : !data ? (
        <p role="status">Đang mở sổ tay…</p>
      ) : !data.items.length ? (
        <p>Đánh dấu bài hoặc viết ghi chú khi đọc để tìm lại tại đây.</p>
      ) : (
        <>
          <ul>
            {data.items.map((item) => (
              <li key={lessonPath(item.courseSlug, item.lessonSlug)}>
                <Link
                  href={
                    lessonPath(item.courseSlug, item.lessonSlug) +
                    (item.hasNote ? "#ghi-chu" : "")
                  }
                >
                  <span className={styles.icon}>
                    {item.hasNote ? (
                      <NotebookPen size={20} aria-hidden />
                    ) : (
                      <BookmarkCheck size={20} aria-hidden />
                    )}
                  </span>
                  <div>
                    <span>{item.courseTitle}</span>
                    <h3>{item.lessonTitle}</h3>
                    <small>
                      {[
                        item.bookmarked && "Đã đánh dấu",
                        item.hasNote && "Có ghi chú",
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </small>
                  </div>
                  <ArrowUpRight size={17} aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
          {data.totalElements > data.size && (
            <nav aria-label="Phân trang sổ tay" className={styles.pages}>
              <button
                className="icon-button"
                type="button"
                aria-label="Trang sổ tay trước"
                disabled={!data.page || query.isFetching}
                onClick={() => setPage(data.page - 1)}
              >
                <ChevronLeft size={18} />
              </button>
              <span role="status">
                Trang {data.page + 1} /{" "}
                {Math.ceil(data.totalElements / data.size)}
              </span>
              <button
                className="icon-button"
                type="button"
                aria-label="Trang sổ tay sau"
                disabled={
                  (data.page + 1) * data.size >= data.totalElements ||
                  query.isFetching
                }
                onClick={() => setPage(data.page + 1)}
              >
                <ChevronRight size={18} />
              </button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}
