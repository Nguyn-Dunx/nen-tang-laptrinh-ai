"use client";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BookOpen } from "lucide-react";
import Link from "next/link";
import { useAuth } from "@/features/auth/use-auth";
import { ErrorState, LoadingState } from "@/components/feedback";
import { catalogQueries, coursePath, lessonPath } from "@/lib/catalog";
import { CourseArt, subject } from "@/features/courses/course-art";
import { learningQueries } from "./learning-api";

export function ContinueLearning({
  showEmpty = false,
  preferred,
}: {
  showEmpty?: boolean;
  preferred?: string;
}) {
  const { user } = useAuth();
  const latest = useQuery(learningQueries.continue(user?.id));
  const first = useQuery(catalogQueries.courses(0));
  const item = latest.data?.item;
  const fallback =
    first.data?.items.find((c) => c.slug === "python-co-ban") ??
    first.data?.items[0];
  const slug = item?.courseSlug ?? preferred ?? fallback?.slug;
  const detail = useQuery({
    ...catalogQueries.course(slug ?? ""),
    enabled: !!slug,
  });
  const progress = useQuery({
    ...learningQueries.course(user?.id, slug ?? ""),
    enabled: !!user && !!slug,
  });
  if (user && latest.isError)
    return (
      <ErrorState error={latest.error} retry={() => void latest.refetch()} />
    );
  if (
    (user && latest.isPending) ||
    first.isPending ||
    (slug && detail.isPending)
  )
    return <LoadingState />;
  if (slug && detail.isError)
    return (
      <ErrorState error={detail.error} retry={() => void detail.refetch()} />
    );
  if (!detail.data || (!item && !showEmpty)) return null;
  const course = detail.data;
  const target =
    course.lessons.find((l) => l.slug === item?.lessonSlug) ??
    course.lessons[0];
  const done = progress.data?.completedLessons;
  const title = item?.title ?? course.title;
  return (
    <section
      className={"study-feature art-" + subject(course)}
      aria-label={item ? "Tiếp tục học" : "Khóa học đề xuất"}
    >
      <div>
        <h2>{title}</h2>
        <p>
          {item ? (
            <>
              {course.title} · Bài {target?.position} trên{" "}
              {course.lessons.length}
            </>
          ) : (
            course.summary
          )}
        </p>
        <div className="study-feature-links">
          {target && (
            <Link
              className="button button-primary"
              href={lessonPath(course.slug, target.slug)}
            >
              {item
                ? "Tiếp tục bài học"
                : done === course.lessons.length
                  ? "Ôn lại bài đầu"
                  : "Bắt đầu học"}
              <ArrowRight size={17} />
            </Link>
          )}
          <Link href={coursePath(course.slug)}>
            <BookOpen size={16} />{" "}
            {item ? "Mục lục" : course.lessons.length + " bài học"}
          </Link>
        </div>
      </div>
      <CourseArt course={course} />
    </section>
  );
}
