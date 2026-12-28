"use client";
import { ReadingLinks } from "@/features/blog/reading-links";

import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Code2,
  List,
  Terminal,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import { useState, useEffect, type CSSProperties } from "react";
import { ReaderTools } from "./reader-tools";
import { ErrorState, LoadingState } from "@/components/feedback";
import { Markdown } from "@/components/markdown";
import { useAuth } from "@/features/auth/use-auth";
import { learningQueries } from "@/features/learning/learning-api";
import { LessonProgress } from "@/features/learning/lesson-progress";
import { LessonSummary } from "@/features/learning/lesson-summary";
import { CourseProgress } from "@/features/learning/course-progress";
import { LessonNotebook } from "@/features/notebook/lesson-notebook";
import { LessonQuiz } from "@/features/assessment/lesson-quiz";
import { TutorPanel } from "@/features/tutor/tutor-panel";
import {
  catalogQueries,
  coursePath,
  exercisePath,
  lessonPath,
} from "@/lib/catalog";

export function LessonReader({
  courseSlug,
  lessonSlug,
}: {
  courseSlug: string;
  lessonSlug: string;
}) {
  const course = useQuery(catalogQueries.course(courseSlug));
  const lesson = useQuery(catalogQueries.lesson(courseSlug, lessonSlug));
  const exercises = useQuery(catalogQueries.exercises(courseSlug, lessonSlug));
  const auth = useAuth();
  const params = useSearchParams();
  const track = params.get("career");
  const level = params.get("level");
  const careers = useQuery({
    queryKey: ["careers", "guest"],
    enabled: !!track && !!level,
    queryFn: ({ signal }) =>
      api.get<components["schemas"]["CareerStage"][]>("/careers", { signal }),
  });
  const from = careers.data?.find(
    (row) =>
      row.track === track &&
      row.level === level &&
      row.skills.some(
        (skill) =>
          skill.courseSlug === courseSlug && skill.lessonSlug === lessonSlug,
      ),
  );
  const progress = useQuery(learningQueries.course(auth.user?.id, courseSlug));
  const [outlineOpen, setOutlineOpen] = useState(false);
  const [focus, setFocus] = useState(false);
  const [size, setSize] = useState(16);
  useEffect(() => {
    if (lesson.data && location.hash === "#tinh-huong") {
      document.querySelector("#bai-hoc #tinh-huong")?.scrollIntoView();
    }
  }, [lesson.data]);
  if (lesson.isPending)
    return (
      <main id="main-content" className="page-container content-page">
        <LoadingState label="Đang mở bài học…" />
      </main>
    );
  if (lesson.isError)
    return (
      <main id="main-content" className="page-container content-page">
        <ErrorState error={lesson.error} retry={() => void lesson.refetch()} />
      </main>
    );
  const data = lesson.data;
  // The demo lessons include a fixed footer. Use the actual originating path for shared lessons.
  const body = from
    ? data.bodyMarkdown.replace(
        /\[Trở về lộ trình [^\]\n]+\]\(\/roadmaps\?career=[a-z-]+&level=[a-z]+\)\s*$/,
        "",
      )
    : data.bodyMarkdown;

  return (
    <main
      id="main-content"
      className="lesson-layout reading-desk"
      data-focus={focus}
      style={{ "--reader-size": size + "px" } as CSSProperties}
    >
      <button
        className="button button-secondary outline-toggle"
        aria-expanded={outlineOpen}
        aria-controls="course-outline"
        onClick={() => setOutlineOpen(!outlineOpen)}
      >
        <List size={17} />
        {outlineOpen ? "Ẩn mục lục" : "Mục lục khóa học"}
      </button>
      <aside
        id="course-outline"
        className={`lesson-sidebar ${outlineOpen ? "is-open" : ""}`}
      >
        <Link href={coursePath(courseSlug)} className="back-link">
          <ArrowLeft size={16} /> {course.data?.title || "Về khóa học"}
        </Link>
        <div className="outline-heading">
          <BookOpen size={18} />
          <h2>Nội dung khóa học</h2>
        </div>
        <CourseProgress courseSlug={courseSlug} compact />
        {course.isPending ? (
          <LoadingState />
        ) : course.isError ? (
          <ErrorState
            error={course.error}
            retry={() => void course.refetch()}
          />
        ) : (
          <ol className="course-outline">
            {course.data.lessons.map((item) => (
              <li key={item.slug}>
                <Link
                  href={lessonPath(courseSlug, item.slug)}
                  className={item.slug === lessonSlug ? "current" : ""}
                  aria-current={item.slug === lessonSlug ? "page" : undefined}
                  onClick={() => setOutlineOpen(false)}
                >
                  <span>
                    {progress.data?.lessons.find(
                      (lesson) => lesson.lessonSlug === item.slug,
                    )?.status === "COMPLETED" ? (
                      <Check size={14} aria-label="Đã hoàn thành" />
                    ) : (
                      String(item.position).padStart(2, "0")
                    )}
                  </span>
                  <span>{item.title}</span>
                  {item.slug === lessonSlug && (
                    <span className="current-indicator" />
                  )}
                </Link>
              </li>
            ))}
          </ol>
        )}
        <nav className="outline-note" aria-label="Di chuyển trong bài">
          <a href="#bai-hoc">Nội dung bài</a>
          {auth.user && (
            <a className="jump-quiz" href="#quiz">
              Quiz cuối bài
            </a>
          )}
          {exercises.data?.length ? <a href="#bai-tap">Bài tập</a> : null}
          <a href="#chuyen-bai">Chuyển bài</a>
        </nav>
      </aside>
      <div className="lesson-main">
        <div className="reading-bar">
          <nav className="breadcrumbs" aria-label="Đường dẫn">
            <Link href="/courses">Khóa học</Link>
            <span>/</span>
            <Link href={coursePath(courseSlug)}>
              {course.data?.title || courseSlug}
            </Link>
            <span>/</span>
            <span>Bài {data.position}</span>
          </nav>
          <ReaderTools
            focus={focus}
            size={size}
            onFocus={setFocus}
            onSize={setSize}
          />
        </div>
        <article className="lesson-article" id="bai-hoc">
          <div className="lesson-title">
            <h1>{data.title}</h1>
          </div>
          {auth.user && (
            <LessonNotebook
              key={`${auth.user.id}/${courseSlug}/${lessonSlug}`}
              userId={auth.user.id}
              courseSlug={courseSlug}
              lessonSlug={lessonSlug}
            />
          )}
          <Markdown tryWebExamples>
            {body.startsWith("## " + data.title + "\n")
              ? body.slice(data.title.length + 4)
              : body}
          </Markdown>
          {from && (
            <Link
              className="back-link"
              href={
                "/roadmaps?career=" +
                encodeURIComponent(from.track) +
                "&level=" +
                encodeURIComponent(from.level)
              }
            >
              <ArrowLeft size={16} />
              Trở về lộ trình {from.name}
            </Link>
          )}
          <ReadingLinks href={lessonPath(courseSlug, lessonSlug)} />
        </article>
        {auth.user && (
          <LessonQuiz
            key={`${auth.user.id}/${courseSlug}/${lessonSlug}`}
            userId={auth.user.id}
            courseSlug={courseSlug}
            lessonSlug={lessonSlug}
          />
        )}
        {(exercises.isPending ||
          exercises.isError ||
          !!exercises.data?.length) && (
          <section className="lesson-exercises" id="bai-tap">
            <div className="section-heading">
              <div>
                <h2>Bài tập thực hành</h2>
              </div>
              <Terminal size={22} />
            </div>
            {exercises.isPending ? (
              <LoadingState />
            ) : exercises.isError ? (
              <ErrorState
                error={exercises.error}
                retry={() => void exercises.refetch()}
              />
            ) : exercises.data.length ? (
              <div className="exercise-links">
                {exercises.data.map((exercise) => (
                  <Link
                    key={exercise.id}
                    href={exercisePath(exercise.id, courseSlug, lessonSlug)}
                  >
                    <span className="exercise-link-icon">
                      <Code2 size={20} />
                    </span>
                    <div>
                      <strong>{exercise.title}</strong>
                      <span>{exercise.language}</span>
                    </div>
                    <ArrowRight size={20} />
                  </Link>
                ))}
              </div>
            ) : (
              <p className="lesson-no-exercise">
                <Check size={18} /> Bài này tập trung vào kiến thức nền. Bạn có
                thể chuyển sang bài tiếp theo.
              </p>
            )}
          </section>
        )}
        <LessonProgress
          key={`${courseSlug}/${lessonSlug}/${auth.user?.id ?? "guest"}`}
          courseSlug={courseSlug}
          lessonSlug={lessonSlug}
        />
        {auth.user &&
          progress.data?.lessons.some(
            (l) => l.lessonSlug === lessonSlug && l.status === "COMPLETED",
          ) && (
            <LessonSummary
              courseSlug={courseSlug}
              lessonSlug={lessonSlug}
              userId={auth.user.id}
              markdown={data.bodyMarkdown}
            />
          )}
        <nav
          id="chuyen-bai"
          className="lesson-navigation"
          aria-label="Chuyển bài học"
        >
          {data.previousLessonSlug ? (
            <Link
              href={lessonPath(courseSlug, data.previousLessonSlug)}
              className="button button-secondary"
            >
              <ArrowLeft size={16} /> Bài trước
            </Link>
          ) : (
            <Link
              href={coursePath(courseSlug)}
              className="button button-secondary"
            >
              <ArrowLeft size={16} /> Về khóa học
            </Link>
          )}
          {data.nextLessonSlug ? (
            <Link
              href={lessonPath(courseSlug, data.nextLessonSlug)}
              className="button button-primary"
            >
              Bài tiếp theo <ArrowRight size={16} />
            </Link>
          ) : (
            <Link
              href={coursePath(courseSlug)}
              className="button button-primary"
            >
              Xem lại mục lục <List size={16} />
            </Link>
          )}
        </nav>
      </div>
      <aside className="lesson-tutor">
        <TutorPanel courseSlug={courseSlug} lessonSlug={lessonSlug} />
      </aside>
    </main>
  );
}
