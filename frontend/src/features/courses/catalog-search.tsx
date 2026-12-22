"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback";
import { api } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import { coursePath, exercisePath, lessonPath } from "@/lib/catalog";
import styles from "./catalog-search.module.css";

export type SearchType = components["schemas"]["CatalogSearchType"];
type SearchItem = components["schemas"]["CatalogSearchItem"];
type SearchPage = components["schemas"]["CatalogSearchPage"];
const typeLabels: Record<SearchType, string> = {
  COURSE: "Khóa học",
  LESSON: "Bài học",
  EXERCISE: "Bài tập",
};

function resultPath({ type, courseSlug, lessonSlug, exerciseId }: SearchItem) {
  if (type === "EXERCISE" && exerciseId && lessonSlug)
    return exercisePath(exerciseId, courseSlug, lessonSlug);
  if (type === "LESSON" && lessonSlug)
    return lessonPath(courseSlug, lessonSlug);
  return coursePath(courseSlug);
}

export function CatalogSearch({
  query,
  type,
  page,
}: {
  query: string;
  type: SearchType | "";
  page: number;
}) {
  const valid = query.length >= 2 && query.length <= 100;
  function href(pageNumber: number) {
    const params = new URLSearchParams({ q: query });
    if (type) params.set("type", type);
    if (pageNumber) params.set("page", String(pageNumber));
    return `/search?${params}`;
  }
  const result = useQuery({
    queryKey: ["catalog-search", query, type, page],
    queryFn: ({ signal }) => api.get<SearchPage>(href(page), { signal }),
    enabled: valid,
  });

  return (
    <main
      id="main-content"
      className={`page-container content-page ${styles.page}`}
    >
      <h1>Tìm kiếm</h1>
      <form
        action="/search"
        method="get"
        role="search"
        className={styles.controls}
        key={`${query}/${type}`}
      >
        <label>
          Từ khóa
          <input
            type="search"
            name="q"
            defaultValue={query}
            minLength={2}
            maxLength={100}
            required
          />
        </label>
        <label>
          Loại nội dung
          <select name="type" defaultValue={type}>
            <option value="">Tất cả</option>
            {Object.entries(typeLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="button button-primary">
          Tìm kiếm
        </button>
      </form>
      {!valid ? (
        <p>Nhập từ 2 đến 100 ký tự để tìm theo tiêu đề.</p>
      ) : result.isPending ? (
        <LoadingState label="Đang tìm nội dung…" />
      ) : result.isError ? (
        <ErrorState error={result.error} retry={() => void result.refetch()} />
      ) : (
        <section aria-label="Kết quả tìm kiếm">
          {result.data.items.length ? (
            <ul className={styles.results} role="list">
              {result.data.items.map((item) => (
                <li key={resultPath(item)} className="panel">
                  <span>{typeLabels[item.type]}</span>
                  <Link className="text-link" href={resultPath(item)}>
                    {item.title}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="Không tìm thấy nội dung">
              Thử từ khóa khác hoặc chọn loại nội dung khác.
            </EmptyState>
          )}
          {(page > 0 || result.data.hasMore) && (
            <nav className={styles.controls} aria-label="Trang kết quả">
              {page > 0 && (
                <Link className="button button-secondary" href={href(page - 1)}>
                  Trang trước
                </Link>
              )}
              <span>Trang {page + 1}</span>
              {result.data.hasMore && (
                <Link className="button button-secondary" href={href(page + 1)}>
                  Trang sau
                </Link>
              )}
            </nav>
          )}
        </section>
      )}
    </main>
  );
}
