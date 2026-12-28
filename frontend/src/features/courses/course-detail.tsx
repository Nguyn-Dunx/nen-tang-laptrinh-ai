"use client";
import { api as mapApi } from "@/lib/api/client";

import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Code2,
  Play,
} from "lucide-react";
import { useState } from "react";
import Link from "next/link";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback";
import { SiteFooter } from "@/components/site-footer";
import { catalogQueries, lessonPath } from "@/lib/catalog";
import { CourseCover } from "./course-catalog";
import { searchText } from "./search-text";
import { CourseProgress } from "@/features/learning/course-progress";
import { courseEntry } from "@/features/learning/course-entry";
import {
  learningQueries,
  progressLabels,
} from "@/features/learning/learning-api";
import { useAuth } from "@/features/auth/use-auth";

export function CourseDetail({ courseSlug }: { courseSlug: string }) {
  const [query, setQuery] = useState("");
  const [remaining, showRemaining] = useState(false);
  const course = useQuery(catalogQueries.course(courseSlug));
  const { user } = useAuth();
  const progress = useQuery(learningQueries.course(user?.id, courseSlug));
  if (course.isPending)
    return (
      <main id="main-content" className="page-container content-page">
        <LoadingState />
      </main>
    );
  if (course.isError)
    return (
      <main id="main-content" className="page-container content-page">
        <ErrorState error={course.error} retry={() => void course.refetch()} />
      </main>
    );
  const data = course.data;
  const entry = courseEntry(data.lessons, progress.data);

  const term = searchText(query);
  const lessons = data.lessons.filter(
    (l) =>
      searchText(l.title).includes(term) &&
      (!remaining || !user || entry.bySlug.get(l.slug)?.status !== "COMPLETED"),
  );
  return (
    <>
      <main id="main-content">
        <div className="study-detail">
          <section className="course-intro">
            <div className="page-container">
              <Link className="back-link" href="/courses">
                <ArrowLeft size={16} /> Tất cả khóa học
              </Link>
              <div className="course-intro-grid">
                <div>
                  <h1>{data.title}</h1>
                  <p>{data.summary}</p>
                  <div className="course-intro-actions">
                    {entry.lesson && (
                      <Link
                        className="button button-primary button-large"
                        href={lessonPath(courseSlug, entry.lesson.slug)}
                      >
                        {entry.label} <ArrowRight size={18} />
                      </Link>
                    )}
                    <Link
                      className="button button-secondary button-large"
                      href={`/roadmaps/${encodeURIComponent(courseSlug)}`}
                    >
                      Xem mục lục bài học <ArrowRight size={16} />
                    </Link>
                  </div>
                  <PracticeMap slug={courseSlug} />
                  <CourseProgress courseSlug={courseSlug} />
                </div>
                <CourseCover course={data} large />
              </div>
            </div>
          </section>
          <section className="page-container course-curriculum">
            <div>
              <div className="section-heading">
                <div>
                  <h2>Nội dung khóa học</h2>
                </div>
                <span className="course-count">
                  {lessons.length}/{data.lessons.length} bài học
                </span>
              </div>
              <div className="lesson-filters">
                <input
                  type="search"
                  className="input"
                  aria-label="Tìm bài trong khóa"
                  placeholder="Tìm bài trong khóa…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                {user && (
                  <label>
                    <input
                      type="checkbox"
                      checked={remaining}
                      onChange={(e) => showRemaining(e.target.checked)}
                    />{" "}
                    Chưa hoàn thành
                  </label>
                )}
              </div>
              {lessons.length ? (
                <ol className="lesson-list">
                  {lessons.map((lesson) => (
                    <li key={lesson.slug}>
                      <Link href={lessonPath(courseSlug, lesson.slug)}>
                        <span className="lesson-number">
                          {String(lesson.position).padStart(2, "0")}
                        </span>
                        <div>
                          <h3>{lesson.title}</h3>
                          <span
                            className={
                              entry.bySlug.get(lesson.slug)?.status ===
                              "COMPLETED"
                                ? "course-lesson-done"
                                : undefined
                            }
                          >
                            {entry.bySlug.get(lesson.slug)?.status ===
                              "COMPLETED" && (
                              <CheckCircle2 size={14} aria-hidden="true" />
                            )}
                            {progress.data
                              ? progressLabels[
                                  entry.bySlug.get(lesson.slug)?.status ??
                                    "NOT_STARTED"
                                ]
                              : "Bài học"}
                          </span>
                        </div>
                        <span className="lesson-open">
                          <Play size={15} /> Mở bài học
                        </span>
                        <ArrowRight className="lesson-arrow" size={19} />
                      </Link>
                    </li>
                  ))}
                </ol>
              ) : (
                <EmptyState title="Không có bài học phù hợp">
                  <button
                    className="text-link"
                    onClick={() => {
                      setQuery("");
                      showRemaining(false);
                    }}
                  >
                    Xóa bộ lọc
                  </button>
                </EmptyState>
              )}
            </div>
            <aside className="study-links">
              <h3>Học cùng khóa này</h3>
              <Link
                href={
                  /^html-|^css-|^javascript-/.test(courseSlug)
                    ? "/playground"
                    : "/practice"
                }
              >
                <Code2 size={19} />
                {/^html-|^css-|^javascript-/.test(courseSlug)
                  ? "Thử mã Web"
                  : "Luyện bài tập"}
                <ArrowRight size={16} />
              </Link>
              {user ? (
                <Link href="/dashboard">
                  <BookOpen size={19} />
                  Sổ tay và quiz cần ôn
                  <ArrowRight size={16} />
                </Link>
              ) : (
                <Link href="/register">
                  <BookOpen size={19} />
                  Tạo tài khoản để lưu tiến độ
                  <ArrowRight size={16} />
                </Link>
              )}
            </aside>
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

function PracticeMap({ slug }: { slug: string }) {
  const path =
    slug === "python-co-ban"
      ? "python-thuc-hanh"
      : slug === "web-co-ban"
        ? "web-nhat-ky"
        : null;
  const { data } = useQuery({
    queryKey: ["practice-map", path],
    enabled: !!path,
    retry: false,
    queryFn: ({ signal }) =>
      mapApi.get<{ title: string }>("/learning-paths/" + path, { signal }),
  });
  return data ? (
    <Link className="text-link" href={"/roadmaps?path=" + path}>
      Sơ đồ thực hành · {data.title} <ArrowRight size={15} />
    </Link>
  ) : null;
}
