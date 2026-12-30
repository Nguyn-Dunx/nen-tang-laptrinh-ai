"use client";

import { useQuery } from "@tanstack/react-query";
import {
  ArrowUpRight,
  ChevronRight,
  Shuffle,
  Search,
  SquareTerminal,
  CircleCheck,
  CircleDashed,
  CircleDot,
  BookOpen,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback";
import {
  catalogQueries,
  coursePath,
  exercisePath,
  lessonPath,
  type CourseSummary,
} from "@/lib/catalog";
import { api } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import { useAuth } from "@/features/auth/use-auth";
import { useAvailability } from "@/features/learning/use-availability";
import { searchText } from "./search-text";
import { CourseArt } from "./course-art";
import styles from "./practice.module.css";

const levels: Record<string, string> = {
  beginner: "Cơ bản",
  easy: "Dễ",
  medium: "Vừa",
  intermediate: "Vừa",
  hard: "Khó",
  advanced: "Nâng cao",
};
type Item = components["schemas"]["PracticeItem"];
function CourseExercises({ course }: { course: CourseSummary }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const { user, isPending } = useAuth();
  const { data: services } = useAvailability(user?.id);
  const slug = course.slug;
  const exercises = useQuery({
    queryKey: ["practice", slug, user?.id],
    enabled: !isPending,
    staleTime: 0,
    queryFn: ({ signal }) =>
      api.get<Item[]>(coursePath(slug) + "/practice", { signal }),
  });
  const rows = exercises.data ?? [];
  const web = !rows.length && /^(html|css|javascript)-/.test(slug);
  const lessons = useQuery({
    ...catalogQueries.course(slug),
    enabled: web && exercises.isSuccess,
  });
  if (exercises.isPending || (web && lessons.isPending))
    return <LoadingState />;
  if (exercises.isError || (web && lessons.isError))
    return (
      <ErrorState
        error={exercises.error ?? lessons.error}
        retry={() => void (exercises.isError ? exercises : lessons).refetch()}
      />
    );
  const done = rows.filter((x) => x.solved).length;
  const term = searchText(query);
  const items = web
    ? (lessons.data?.lessons ?? []).map((l) => ({
        title: l.title,
        subtitle: "Ví dụ tương tác",
        href: lessonPath(slug, l.slug) + "#vi-du",
        status: "",
        level: "Web",
        language: "",
        attempts: 0,
      }))
    : rows.map((row) => ({
        title: row.title,
        subtitle: row.lessonTitle,
        href: exercisePath(row.id, slug, row.lessonSlug),
        status: row.solved ? "Đã giải" : row.attempts ? "Đã thử" : "Chưa thử",
        level: levels[row.difficulty.toLowerCase()] ?? row.difficulty,
        language: row.language,
        attempts: row.attempts,
      }));
  const visible = items.filter(
    (item) =>
      (!user || !filter || item.status === filter) &&
      (!difficulty || item.level === difficulty) &&
      searchText(item.title + " " + item.subtitle).includes(term),
  );
  const choices = Array.from(new Set(items.map((i) => i.level)));
  return (
    <>
      <aside className={styles.summary}>
        <CourseArt course={course} />
        <div className={styles.info}>
          <h2>{course.title}</h2>
          <p>{course.summary}</p>
          {user && !!rows.length && (
            <>
              <div className={styles.progress}>
                <span>Đã giải</span>
                <b>
                  {done} / {rows.length}
                </b>
              </div>
              <progress
                aria-label="Tiến độ giải bài"
                value={done}
                max={rows.length}
              />
            </>
          )}
          <Link href={coursePath(slug)}>
            <BookOpen size={17} /> Ôn lại bài học <ArrowUpRight size={16} />
          </Link>
        </div>
      </aside>
      <section className={styles.bank} aria-label="Danh sách thực hành">
        {!items.length ? (
          <EmptyState title="Chưa có bài tập trong khóa học">
            Hãy đọc bài học trước hoặc chọn một khóa học khác.
          </EmptyState>
        ) : (
          <>
            <div className={styles.controls}>
              <label>
                <Search size={19} />
                <input
                  type="search"
                  aria-label="Tìm bài tập"
                  placeholder={web ? "Tìm ví dụ…" : "Tìm bài tập hoặc bài học…"}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
              {choices.length > 1 && (
                <select
                  aria-label="Độ khó"
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value)}
                >
                  <option value="">Mọi độ khó</option>
                  {choices.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              )}
              {user && !web && (
                <select
                  aria-label="Trạng thái"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  <option value="">Mọi trạng thái</option>
                  <option>Chưa thử</option>
                  <option>Đã thử</option>
                  <option>Đã giải</option>
                </select>
              )}
              <button
                disabled={!visible.length}
                onClick={() =>
                  router.push(
                    visible[Math.floor(Math.random() * visible.length)].href,
                  )
                }
              >
                <Shuffle size={17} /> Chọn ngẫu nhiên
              </button>
            </div>
            {!web && services?.submissionsEnabled === false && (
              <div className={styles.notice}>
                Máy chấm đang tạm nghỉ. Bạn vẫn có thể đọc đề và viết bản nháp.
              </div>
            )}
            <div className={styles.list}>
              <div className={styles.head}>
                <span aria-live="polite">
                  {visible.length} {web ? "ví dụ" : "bài tập"}
                </span>
                <span>{web ? "Môi trường" : "Độ khó"}</span>
                <span>
                  {web ? "Thao tác" : user ? "Trạng thái" : "Ngôn ngữ"}
                </span>
              </div>
              {!visible.length && (
                <button
                  className={styles.clear}
                  onClick={() => {
                    setFilter("");
                    setDifficulty("");
                    setQuery("");
                  }}
                >
                  Không có kết quả · Xóa bộ lọc
                </button>
              )}
              {visible.map((item) => (
                <Link
                  key={item.href}
                  className={`practice-row ${styles.row}`}
                  href={item.href}
                >
                  <div className={styles.title}>
                    <strong>{item.title}</strong>
                    <span>{item.subtitle}</span>
                  </div>
                  <span className={styles.level} data-level={item.level}>
                    {item.level}
                  </span>
                  <span className={styles.state} data-state={item.status}>
                    {web ? (
                      "Thử mã"
                    ) : user ? (
                      <>
                        {item.status === "Đã giải" ? (
                          <CircleCheck size={16} />
                        ) : item.attempts ? (
                          <CircleDot size={16} />
                        ) : (
                          <CircleDashed size={16} />
                        )}
                        {item.status}
                      </>
                    ) : (
                      item.language
                    )}
                  </span>
                  <ChevronRight size={18} />
                </Link>
              ))}
            </div>
          </>
        )}
      </section>
    </>
  );
}
export function PracticeCatalog() {
  const [page, setPage] = useState(0);
  const courses = useQuery(catalogQueries.courses(page));
  const [selection, setSelection] = useState("");
  const list = courses.data?.items ?? [];
  const selected =
    list.find((c) => c.slug === selection) ??
    list.find((c) => c.slug === "python-co-ban") ??
    list[0];
  return (
    <main id="main-content" className={styles.page}>
      <header>
        <div>
          <h1>Thực hành lập trình</h1>
          <p>
            Giải bài Python theo từng bài học hoặc thử mã Web ngay trong trình
            duyệt.
          </p>
        </div>
        <Link href="/playground">
          <SquareTerminal size={20} />
          Thử mã Web
          <ArrowUpRight size={18} />
        </Link>
      </header>
      {courses.isPending ? (
        <LoadingState />
      ) : courses.isError ? (
        <ErrorState
          error={courses.error}
          retry={() => void courses.refetch()}
        />
      ) : selected ? (
        <div className={styles.grid}>
          <div className={styles.picker}>
            <select
              aria-label="Bài tập theo khóa học"
              value={selected.slug}
              onChange={(e) => setSelection(e.target.value)}
            >
              {list.map((c) => (
                <option value={c.slug} key={c.slug}>
                  {c.title}
                </option>
              ))}
            </select>
            {courses.data.totalElements > courses.data.size && (
              <nav
                className={`pagination ${styles.coursePages}`}
                aria-label="Phân trang khóa thực hành"
              >
                <button
                  type="button"
                  disabled={page === 0}
                  onClick={() => setPage(page - 1)}
                >
                  Khóa trước
                </button>
                <span>
                  {page + 1}/
                  {Math.ceil(courses.data.totalElements / courses.data.size)}
                </span>
                <button
                  type="button"
                  disabled={
                    (page + 1) * courses.data.size >= courses.data.totalElements
                  }
                  onClick={() => setPage(page + 1)}
                >
                  Khóa tiếp theo
                </button>
              </nav>
            )}
          </div>
          <CourseExercises course={selected} key={selected.slug} />
        </div>
      ) : (
        <EmptyState title="Thư viện thực hành đang được chuẩn bị">
          Các bài tập sẽ xuất hiện cùng khóa học đã xuất bản.
        </EmptyState>
      )}
    </main>
  );
}
