"use client";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, BookOpen, Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback";
import { PageNavigation } from "@/components/page-navigation";
import { SiteFooter } from "@/components/site-footer";
import { catalogQueries, coursePath, type CourseSummary } from "@/lib/catalog";
import { ContinueLearning } from "@/features/learning/continue-learning";
import { learningQueries } from "@/features/learning/learning-api";
import { useAuth } from "@/features/auth/use-auth";
import { CourseArt, subject } from "./course-art";
import { searchText } from "./search-text";

export function CourseCover({
  course,
}: {
  course: CourseSummary;
  large?: boolean;
}) {
  return <CourseArt course={course} />;
}
const levels = {
  BEGINNER: "Nhập môn",
  INTERMEDIATE: "Trung cấp",
  ADVANCED: "Nâng cao",
};
export function CatalogItem({ course }: { course: CourseSummary }) {
  const info = useQuery(catalogQueries.course(course.slug));
  return (
    <Link href={coursePath(course.slug)} className="study-book">
      <CourseArt course={course} />
      <h3>{course.title}</h3>
      <p>{course.summary}</p>
      <span>
        <BookOpen size={16} aria-hidden />
        {course.studyLevel && levels[course.studyLevel] + " · "}
        {info.data ? info.data.lessons.length + " bài học" : "Xem mục lục"}
        <ArrowUpRight size={18} aria-hidden />
      </span>
    </Link>
  );
}
function matchesTopic(course: CourseSummary, topic: string) {
  if (topic === "all") return true;
  const key = subject(course);
  if (topic === "web") return ["html", "css", "javascript"].includes(key);
  if (topic === "python")
    return /python/i.test(course.title + " " + course.slug);
  if (topic === "tools") return ["git", "linux", "http"].includes(key);
  if (topic === "data") return ["data", "sql"].includes(key);
  return topic === key;
}

export function CourseCatalog() {
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState("");
  const [level, setLevel] = useState("");
  const [topic, setTopic] = useState("all");
  const { user } = useAuth();
  const courses = useQuery(catalogQueries.courses(page));
  const latest = useQuery(learningQueries.continue(user?.id));
  const data = courses.data;
  const query = searchText(search);
  const featured =
    !level &&
    !query &&
    topic === "all" &&
    !page &&
    (data?.items.length ?? 0) > 0;
  const selected = featured
    ? (latest.data?.item?.courseSlug ??
      data?.items.find((c) => c.slug === "python-co-ban")?.slug ??
      data?.items[0].slug)
    : null;
  const items =
    data?.items.filter(
      (c) =>
        c.slug !== selected &&
        searchText(c.title + " " + c.summary).includes(query) &&
        matchesTopic(c, topic) &&
        (!level || c.studyLevel === level),
    ) ?? [];
  return (
    <>
      <main className="page-container study-library" id="main-content">
        <div className="study-heading">
          <h1>Thư viện khóa học</h1>
          <select
            className="input"
            style={{ width: "auto" }}
            aria-label="Lọc theo trình độ"
            value={level}
            onChange={(e) => {
              setLevel(e.target.value);
              setPage(0);
            }}
          >
            <option value="">Mọi trình độ</option>
            {Object.entries(levels).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
          <label className="search-field">
            <Search size={18} />
            <input
              aria-label="Tìm trong trang khóa học hiện tại"
              type="search"
              placeholder="Tìm tên hoặc nội dung khóa học"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </label>
        </div>
        {featured && <ContinueLearning showEmpty />}
        <div id="courses" className="study-list-heading">
          <h2>
            {query
              ? "Kết quả tìm kiếm"
              : featured && items.length
                ? "Khóa học khác"
                : "Khóa học"}
          </h2>
          <div className="study-tabs" role="group" aria-label="Lọc khóa học">
            {[
              ["all", "Tất cả"],
              ["web", "Lập trình web"],
              ["python", "Python"],
              ["java", "Java"],
              ["algorithm", "Thuật toán"],
              ["data", "Dữ liệu"],
              ["tools", "Công cụ & API"],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={topic === id}
                onClick={() => setTopic(id)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        {courses.isPending ? (
          <LoadingState />
        ) : courses.isError ? (
          <ErrorState
            error={courses.error}
            retry={() => void courses.refetch()}
          />
        ) : items.length ? (
          <div className="study-books">
            {items.map((course) => (
              <CatalogItem key={course.slug} course={course} />
            ))}
          </div>
        ) : !featured ? (
          <EmptyState title="Không có khóa học phù hợp">
            <button
              type="button"
              className="text-link"
              onClick={() => {
                setSearch("");
                setTopic("all");
                setLevel("");
              }}
            >
              Xóa bộ lọc
            </button>
          </EmptyState>
        ) : (
          <Link className="text-link" href="/practice">
            Mở thư viện bài tập <ArrowUpRight size={17} />
          </Link>
        )}
        {data && (
          <PageNavigation {...data} onPage={setPage} className="pagination" />
        )}
      </main>
      <SiteFooter />
    </>
  );
}
