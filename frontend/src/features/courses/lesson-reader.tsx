"use client";

import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Circle,
  CircleCheck,
  CircleDot,
  Clock,
  Code2,
  List,
  Terminal,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ErrorState, LoadingState } from "@/components/feedback";
import { Markdown } from "@/components/markdown";
import { useAuth } from "@/features/auth/use-auth";
import {
  learningQueries,
  progressLabels,
} from "@/features/learning/learning-api";
import { LessonProgress } from "@/features/learning/lesson-progress";
import { CourseProgress } from "@/features/learning/course-progress";
import { LessonFeedback } from "@/features/learning/lesson-feedback";
import { LessonNotebook } from "@/features/notebook/lesson-notebook";
import { LessonQuiz } from "@/features/assessment/lesson-quiz";
import { TutorPanel } from "@/features/tutor/tutor-panel";
import {
  catalogQueries,
  coursePath,
  exercisePath,
  lessonPath,
} from "@/lib/catalog";
import navigationStyles from "./lesson-navigation.module.css";
import outlineStyles from "./lesson-outline.module.css";
import { LessonReadingPosition } from "./lesson-reading-position";

const lessonStatusIcons = {
  NOT_STARTED: Circle,
  IN_PROGRESS: CircleDot,
  COMPLETED: CircleCheck,
};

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
  const progress = useQuery(learningQueries.course(auth.user?.id, courseSlug));
  const [outlineOpen, setOutlineOpen] = useState(false);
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
  const lessonStatuses = new Map(
    progress.isSuccess
      ? progress.data.lessons.map((item) => [item.lessonSlug, item.status])
      : [],
  );
  const readingMinutes = Math.max(
    1,
    Math.ceil(data.bodyMarkdown.trim().split(/\s+/u).length / 180),
  );

  return (
    <main id="main-content" className="lesson-layout">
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
            {course.data.lessons.map((item) => {
              const status = lessonStatuses.get(item.slug);
              const Icon = status && lessonStatusIcons[status];
              const current = item.slug === lessonSlug;
              return (
                <li key={item.slug}>
                  <Link
                    href={lessonPath(courseSlug, item.slug)}
                    className={current ? "current" : ""}
                    aria-current={current ? "page" : undefined}
                    onClick={() => setOutlineOpen(false)}
                  >
                    <span>{String(item.position).padStart(2, "0")}</span>
                    <span className={outlineStyles.entry}>
                      {item.title}
                      {status && Icon && (
                        <span className={outlineStyles.status}>
                          <Icon size={13} aria-hidden="true" />
                          {progressLabels[status]}
                        </span>
                      )}
                    </span>
                    {current && (
                      <span className="current-indicator" aria-hidden="true" />
                    )}
                  </Link>
                </li>
              );
            })}
          </ol>
        )}
        <p className="outline-note">
          Kiến thức vững bắt đầu từ từng bài học nhỏ.
        </p>
      </aside>
      <div className="lesson-main">
        <nav className="breadcrumbs" aria-label="Đường dẫn">
          <Link href="/courses">Khóa học</Link>
          <span>/</span>
          <Link href={coursePath(courseSlug)}>
            {course.data?.title || courseSlug}
          </Link>
          <span>/</span>
          <span>Bài {data.position}</span>
        </nav>
        <article className="lesson-article">
          <div className="lesson-title">
            <span className="inline-label">
              <BookOpen size={15} /> Bài {data.position}
            </span>
            <h1>{data.title}</h1>
            <span className="inline-label">
              <Clock size={15} aria-hidden="true" /> Ước tính {readingMinutes}{" "}
              phút đọc
            </span>
          </div>
          {auth.user && (
            <LessonNotebook
              key={`${auth.user.id}/${courseSlug}/${lessonSlug}`}
              userId={auth.user.id}
              courseSlug={courseSlug}
              lessonSlug={lessonSlug}
            />
          )}
          <LessonReadingPosition
            storageKey={
              auth.isPending
                ? null
                : `edusky:lesson-reading:v1:${auth.user?.id ?? "guest"}:${courseSlug}/${lessonSlug}`
            }
          >
            <Markdown tryWebExamples>{data.bodyMarkdown}</Markdown>
          </LessonReadingPosition>
        </article>
        <LessonFeedback
          key={`${courseSlug}/${lessonSlug}`}
          courseSlug={courseSlug}
          lessonSlug={lessonSlug}
        />
        {auth.user && (
          <LessonQuiz
            key={`${auth.user.id}/${courseSlug}/${lessonSlug}`}
            userId={auth.user.id}
            courseSlug={courseSlug}
            lessonSlug={lessonSlug}
          />
        )}
        <section className="lesson-exercises">
          <div className="section-heading">
            <div>
              <h2>Đến lượt bạn thực hành</h2>
              <p>Đưa kiến thức vừa học vào lời giải của riêng mình.</p>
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
        <LessonProgress
          key={`${courseSlug}/${lessonSlug}/${auth.user?.id ?? "guest"}`}
          courseSlug={courseSlug}
          lessonSlug={lessonSlug}
          nextLessonSlug={data.nextLessonSlug}
          nextLessonTitle={
            course.data?.lessons.find(
              ({ slug }) => slug === data.nextLessonSlug,
            )?.title
          }
        />
        <nav
          className={`lesson-navigation ${navigationStyles.navigation}`}
          aria-label="Chuyển bài học"
        >
          {data.previousLessonSlug ? (
            <Link
              href={lessonPath(courseSlug, data.previousLessonSlug)}
              className="button button-secondary"
            >
              <ArrowLeft size={16} aria-hidden="true" />
              <LessonDestination
                label="Bài trước"
                title={
                  course.data?.lessons.find(
                    ({ slug }) => slug === data.previousLessonSlug,
                  )?.title
                }
              />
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
              <LessonDestination
                label="Bài tiếp theo"
                title={
                  course.data?.lessons.find(
                    ({ slug }) => slug === data.nextLessonSlug,
                  )?.title
                }
              />
              <ArrowRight size={16} aria-hidden="true" />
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

function LessonDestination({
  label,
  title,
}: {
  label: string;
  title?: string;
}) {
  return (
    <span>
      {label}
      {title && <strong>{title}</strong>}
    </span>
  );
}
