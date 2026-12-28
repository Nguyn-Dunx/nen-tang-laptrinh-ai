"use client";

import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Circle,
  Play,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback";
import { useAuth } from "@/features/auth/use-auth";
import { catalogQueries, coursePath, lessonPath } from "@/lib/catalog";
import { CourseProgress } from "./course-progress";
import { learningQueries, progressLabels } from "./learning-api";
import { CourseArt } from "@/features/courses/course-art";
import { SiteFooter } from "@/components/site-footer";
import { RoadmapOverview } from "@/features/roadmaps/roadmap-overview";

export function Roadmaps({
  path,
  node,
  level,
  skills,
  pathPage,
}: {
  path?: string;
  node?: string;
  level?: string;
  skills: boolean;
  pathPage: number;
}) {
  const [page, setPage] = useState(0);
  const courses = useQuery(catalogQueries.courses(page));
  return (
    <>
      <main id="main-content" className="page-container roadmap-index">
        <RoadmapOverview
          initialSlug={path}
          initialNode={node}
          level={level}
          skills={skills}
          page={pathPage}
        />
        <div className="section-heading">
          <div>
            <h2>Mục lục theo khóa</h2>
            <p>Xem thứ tự các bài và tiến độ trong khóa đã xuất bản.</p>
          </div>
        </div>
        {courses.isPending ? (
          <LoadingState />
        ) : courses.isError ? (
          <ErrorState
            error={courses.error}
            retry={() => void courses.refetch()}
          />
        ) : courses.data.items.length ? (
          <div className="roadmap-course-list">
            {courses.data.items.map((course) => (
              <Link
                key={course.slug}
                className="roadmap-course-link"
                href={`/roadmaps/${encodeURIComponent(course.slug)}`}
              >
                <CourseArt course={course} />
                <div>
                  <h3>{course.title}</h3>
                  <p>{course.summary}</p>
                </div>
                <ArrowRight size={22} />
              </Link>
            ))}
          </div>
        ) : (
          <EmptyState title="Chưa có khóa học đã xuất bản">
            Mục lục sẽ có khi khóa được xuất bản.
          </EmptyState>
        )}
        {courses.data && courses.data.totalElements > courses.data.size && (
          <div className="pagination">
            <button
              className="button button-secondary"
              disabled={page === 0 || courses.isFetching}
              onClick={() => setPage(page - 1)}
            >
              Trang trước
            </button>
            <span>Trang {page + 1}</span>
            <button
              className="button button-secondary"
              disabled={
                (page + 1) * courses.data.size >= courses.data.totalElements ||
                courses.isFetching
              }
              onClick={() => setPage(page + 1)}
            >
              Trang sau
            </button>
          </div>
        )}
      </main>
      <SiteFooter />
    </>
  );
}

export function RoadmapDetail({ courseSlug }: { courseSlug: string }) {
  const { user } = useAuth();
  const roadmap = useQuery(learningQueries.roadmap(courseSlug));
  const progress = useQuery(learningQueries.course(user?.id, courseSlug));
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const detailPanel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (selectedSlug && window.matchMedia("(max-width: 760px)").matches) {
      detailPanel.current?.scrollIntoView({
        block: "nearest",
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
    }
  }, [selectedSlug]);
  if (roadmap.isPending)
    return (
      <main id="main-content" className="page-container content-page">
        <LoadingState label="Đang mở lộ trình…" />
      </main>
    );
  if (roadmap.isError)
    return (
      <main id="main-content" className="page-container content-page">
        <ErrorState
          error={roadmap.error}
          retry={() => void roadmap.refetch()}
        />
      </main>
    );
  const data = roadmap.data;
  const selected =
    data.nodes.find((node) => node.lessonSlug === selectedSlug) ??
    data.nodes.find((node) =>
      progress.data?.lessons.some(
        (lesson) =>
          lesson.lessonSlug === node.lessonSlug &&
          lesson.status === "IN_PROGRESS",
      ),
    ) ??
    data.nodes[0];
  const statuses = new Map(
    progress.data?.lessons.map((lesson) => [lesson.lessonSlug, lesson.status]),
  );
  const joined = new Set(data.edges.map((edge) => `${edge.from}/${edge.to}`));

  return (
    <main id="main-content" className="page-container roadmap-page">
      <Link className="back-link" href="/roadmaps">
        <ArrowLeft size={16} />
        Tất cả lộ trình
      </Link>
      <header className="roadmap-heading">
        <div>
          <h1>{data.title}</h1>
          <p>
            Từ bài đầu tiên đến khi nắm vững nền tảng. Chọn một bước để xem và
            bắt đầu học.
          </p>
        </div>
        <Link className="button button-secondary" href={coursePath(courseSlug)}>
          <BookOpen size={17} />
          Xem khóa học
        </Link>
      </header>
      <div className="roadmap-progress">
        <CourseProgress courseSlug={courseSlug} />
        {!user && (
          <p>
            <Link
              className="text-link"
              href={`/login?returnTo=${encodeURIComponent(`/roadmaps/${courseSlug}`)}`}
            >
              Đăng nhập
            </Link>{" "}
            để lưu tiến độ theo từng bài học.
          </p>
        )}
      </div>
      {data.nodes.length ? (
        <div className="roadmap-layout">
          <section
            className="roadmap-graph"
            aria-label="Các bước trong lộ trình"
          >
            <ol>
              {data.nodes.map((node, index) => {
                const state = statuses.get(node.lessonSlug);
                const isSelected = node.id === selected?.id;
                const hasEdge =
                  index > 0 &&
                  joined.has(`${data.nodes[index - 1].id}/${node.id}`);
                return (
                  <li
                    key={node.id}
                    className={`${index % 2 ? "roadmap-step-right" : "roadmap-step-left"} ${hasEdge ? "is-connected" : ""}`}
                  >
                    <button
                      aria-pressed={isSelected}
                      className={`roadmap-node ${isSelected ? "is-selected" : ""} ${state === "COMPLETED" ? "is-completed" : ""}`}
                      onClick={() => setSelectedSlug(node.lessonSlug)}
                    >
                      <span className="roadmap-step-number">
                        {state === "COMPLETED" ? (
                          <Check size={19} />
                        ) : state === "IN_PROGRESS" ? (
                          <Play size={17} />
                        ) : (
                          String(node.position).padStart(2, "0")
                        )}
                      </span>
                      <span>
                        <strong>{node.title}</strong>
                        <small>
                          {state ? progressLabels[state] : "Bài học"}
                        </small>
                      </span>
                      <ArrowRight size={17} />
                    </button>
                  </li>
                );
              })}
            </ol>
          </section>
          <aside
            ref={detailPanel}
            className="roadmap-detail-panel"
            aria-label="Bài học được chọn"
            aria-live="polite"
          >
            {selected && (
              <>
                <CourseArt course={{ title: data.title, slug: courseSlug }} />
                <span className="inline-label">
                  Bài {selected.position} / {data.nodes.length}
                </span>
                <h2>{selected.title}</h2>
                <p>
                  {statuses.get(selected.lessonSlug) === "COMPLETED"
                    ? "Bạn đã hoàn thành bài này. Có thể mở lại để ôn tập kiến thức."
                    : "Mở bài học, đọc ví dụ và luyện tập để đi tiếp trên hành trình của bạn."}
                </p>
                <Link
                  className="button button-primary"
                  href={lessonPath(courseSlug, selected.lessonSlug)}
                >
                  Mở bài học <ArrowRight size={17} />
                </Link>
                <div className="roadmap-legend">
                  <span>
                    <Check size={14} />
                    Đã hoàn thành
                  </span>
                  <span>
                    <Play size={13} />
                    Đang học
                  </span>
                  <span>
                    <Circle size={13} />
                    Chưa bắt đầu
                  </span>
                </div>
                <p className="small-copy">
                  Bạn có thể mở bất kỳ bài học đã xuất bản nào trong lộ trình.
                </p>
              </>
            )}
          </aside>
        </div>
      ) : (
        <EmptyState title="Chưa có bài học trong lộ trình">
          Nội dung đã xuất bản sẽ được nối theo thứ tự tại đây.
        </EmptyState>
      )}
    </main>
  );
}
