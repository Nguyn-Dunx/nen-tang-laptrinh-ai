"use client";
import { CareerResume } from "@/features/roadmaps/career-plan";

import {
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronRight,
  Pencil,
  Route,
  Terminal,
  X,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/features/auth/use-auth";
import { VerificationNotice } from "@/features/auth/verification-notice";
import { PracticeReview } from "@/features/revision/practice-review";
import { SavedLessons } from "@/features/notebook/saved-lessons";
import { CourseArt } from "@/features/courses/course-art";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback";
import { PageNavigation } from "@/components/page-navigation";
import { catalogQueries, coursePath, lessonPath } from "@/lib/catalog";
import { api } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import { CourseProgress } from "./course-progress";
import { ContinueLearning } from "./continue-learning";
import { Activity, PersonalPlan } from "./personal-plan";
import { learningQueries } from "./learning-api";

type Week = components["schemas"]["StudyOverview"];
const endpoint = "/me/learning/study";
const weekdays = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
function WeekPlan({ id, week }: { id: number; week: Week }) {
  const client = useQueryClient();
  const [editing, edit] = useState(false);
  const [goal, setGoal] = useState(String(week.goal));
  const count = week.completed.reduce((sum, n) => sum + n, 0);
  const save = useMutation({
    mutationFn: () => api.put<Week>(endpoint, { lessons: Number(goal) }),
    onSuccess: (next) => {
      client.setQueryData(["learning", id, "study"], next);
      edit(false);
    },
  });
  const monday = new Date(week.monday + "T00:00:00Z");
  return (
    <section className="study-week" aria-label="Mục tiêu tuần">
      <div className="study-line">
        <h2>Mục tiêu tuần</h2>
        {!editing && (
          <button
            className="study-edit"
            aria-label="Đổi mục tiêu tuần"
            onClick={() => {
              save.reset();
              setGoal(String(week.goal));
              edit(true);
            }}
          >
            <Pencil size={14} /> Chỉnh sửa
          </button>
        )}
      </div>
      {editing ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!save.isPending) save.mutate();
          }}
        >
          <label>
            Số bài mỗi tuần
            <input
              className="input"
              type="number"
              required
              min={1}
              max={21}
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
            />
          </label>
          <button
            type="submit"
            className="button button-primary"
            disabled={save.isPending}
          >
            Lưu
          </button>
          <button
            type="button"
            aria-label="Hủy chỉnh sửa"
            className="icon-button"
            disabled={save.isPending}
            onClick={() => edit(false)}
          >
            <X size={16} />
          </button>
          {save.isError && <span role="alert">Chưa lưu được. Thử lại.</span>}
        </form>
      ) : (
        <>
          <p className="study-count">
            <strong>
              {count}/{week.goal}
            </strong>{" "}
            bài hoàn thành
          </p>
          <progress
            value={Math.min(count, week.goal)}
            max={week.goal}
            aria-label="Tiến độ mục tiêu tuần"
          />
        </>
      )}
      <ol>
        {week.completed.map((n, i) => {
          const day = new Date(monday.getTime() + 86400000 * i);
          const date = day.getUTCDate() + "/" + (day.getUTCMonth() + 1);
          const label = date + " · " + n + " bài hoàn thành";
          return (
            <li
              key={i}
              aria-label={label}
              title={label}
              aria-current={i + 1 === week.today ? "date" : undefined}
              data-done={!!n}
            >
              <span>{weekdays[i]}</span>
              <b>
                {n === 1 ? (
                  <Check size={17} aria-hidden />
                ) : (
                  n || day.getUTCDate()
                )}
              </b>
            </li>
          );
        })}
      </ol>
      <small>
        {count >= week.goal
          ? "Bạn đã đạt mục tiêu tuần này."
          : "Còn " + (week.goal - count) + " bài để đạt mục tiêu."}{" "}
        Tính từ thứ Hai, giờ Việt Nam.
      </small>
    </section>
  );
}
function MyCourses({ id }: { id: number }) {
  const [page, setPage] = useState(0);
  const [filter, setFilter] = useState("all");
  const courses = useQuery(catalogQueries.courses(page));
  const records = courses.data?.items ?? [];
  const progress = useQueries({
    queries: records.map((c) => learningQueries.course(id, c.slug)),
  });
  const rows = records
    .map((course, i) => {
      const stats = progress[i]?.data;
      const last = Math.max(
        0,
        ...(stats?.lessons.map((l) => Date.parse(l.lastViewedAt ?? "") || 0) ??
          []),
      );
      return { course, last, complete: stats?.percent === 100 };
    })
    .filter(
      (row) =>
        filter === "all" ||
        (filter === "active" ? row.last && !row.complete : row.complete),
    )
    .sort((a, b) => b.last - a.last);
  const hasProgress = progress.some((q) => q.isPending);
  return (
    <section className="study-courses">
      <div className="study-line">
        <h2>Tiến độ theo khóa học</h2>
        <select
          aria-label="Lọc tiến độ"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="all">Tất cả</option>
          <option value="active">Đang học</option>
          <option value="done">Hoàn thành</option>
        </select>
      </div>
      {courses.isPending ? (
        <LoadingState />
      ) : courses.isError ? (
        <ErrorState
          error={courses.error}
          retry={() => void courses.refetch()}
        />
      ) : (
        <>
          {rows.length ? (
            rows.map(({ course }) => (
              <div key={course.slug} className="study-course">
                <CourseArt course={course} />
                <div>
                  <h3>
                    <Link href={coursePath(course.slug)}>{course.title}</Link>
                  </h3>
                  <CourseProgress courseSlug={course.slug} compact />
                </div>
                <ChevronRight size={18} aria-hidden />
              </div>
            ))
          ) : hasProgress ? (
            <LoadingState />
          ) : progress.some((q) => q.isError) ? (
            <button
              className="text-link"
              onClick={() => progress.forEach((q) => void q.refetch())}
            >
              Tải lại tiến độ
            </button>
          ) : (
            <EmptyState title="Chưa có khóa phù hợp">
              <Link className="text-link" href="/courses">
                Khám phá khóa học
              </Link>
            </EmptyState>
          )}
          {courses.data && (
            <PageNavigation {...courses.data} onPage={setPage} />
          )}
        </>
      )}
    </section>
  );
}
function Workspace({ id }: { id: number }) {
  const study = useQuery({
    queryKey: ["learning", id, "study"],
    queryFn: ({ signal }) => api.get<Week>(endpoint, { signal }),
    gcTime: 0,
    staleTime: 0,
    refetchOnMount: "always",
    refetchInterval: 300000,
  });
  return (
    <main id="main-content" className="page-container study-dashboard">
      <div className="study-heading">
        <h1>Góc học tập</h1>
        <nav aria-label="Hoạt động học tập">
          <Link href="/roadmaps">
            <Route size={17} /> Lộ trình nghề nghiệp
          </Link>
          <Link href="/practice">
            <Terminal size={17} /> Thư viện thực hành
          </Link>
        </nav>
      </div>
      <VerificationNotice />
      <div className="study-columns">
        <div>
          <CareerResume id={id} />
          <ContinueLearning
            showEmpty
            preferred={study.data?.plan?.preferences.courseSlug}
          />
          {study.data && <PersonalPlan week={study.data} id={id} />}
          <MyCourses id={id} />
          <PracticeReview userId={id} />
        </div>
        <aside>
          {study.isPending ? (
            <LoadingState />
          ) : study.isError ? (
            <ErrorState
              error={study.error}
              retry={() => void study.refetch()}
            />
          ) : (
            <>
              <WeekPlan week={study.data} id={id} />
              <Activity week={study.data} />
            </>
          )}
          <section className="study-review" aria-label="Quiz cần ôn">
            <h2>Quiz cần ôn</h2>
            {study.data?.review.length
              ? study.data.review.map((r) => (
                  <div key={r.courseSlug + "/" + r.lessonSlug}>
                    <Link
                      href={lessonPath(r.courseSlug, r.lessonSlug) + "#quiz"}
                    >
                      <span>{r.title}</span>
                      <strong>
                        {r.correct}/{r.total}
                      </strong>
                      <ArrowUpRight size={16} />
                    </Link>
                    <details>
                      <summary>Ôn {r.missed.length} câu sai</summary>
                      <ul>
                        {r.missed.map((question, i) => (
                          <li key={i}>{question}</li>
                        ))}
                      </ul>
                      <Link
                        href={lessonPath(r.courseSlug, r.lessonSlug) + "#quiz"}
                        className="text-link"
                      >
                        Xem giải thích và làm lại
                      </Link>
                    </details>
                  </div>
                ))
              : study.data && (
                  <p>
                    Chưa có câu sai cần ôn. Sau mỗi quiz, bạn có thể mở lại bài
                    và xem giải thích tại đây.
                  </p>
                )}
          </section>
          <SavedLessons userId={id} />
        </aside>
      </div>
    </main>
  );
}
export function Dashboard() {
  const auth = useAuth();
  if (auth.isPending)
    return (
      <main id="main-content" className="page-container content-page">
        <LoadingState />
      </main>
    );
  if (auth.user) return <Workspace key={auth.user.id} id={auth.user.id} />;
  return (
    <main id="main-content" className="page-container content-page">
      {auth.error ? (
        <ErrorState error={auth.error} retry={() => void auth.refetch()} />
      ) : (
        <>
          <h1>Góc học tập của bạn</h1>
          <p>Đăng nhập để xem tiến độ và tiếp nối bài đang học.</p>
          <Link
            className="button button-primary"
            href="/login?returnTo=%2Fdashboard"
          >
            Đăng nhập <ArrowRight size={17} />
          </Link>
        </>
      )}
    </main>
  );
}
