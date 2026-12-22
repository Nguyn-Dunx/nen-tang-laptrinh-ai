"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BookOpen, Code2, MailCheck, Route } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/features/auth/use-auth";
import { VerificationNotice } from "@/features/auth/verification-notice";
import { PracticeReview } from "@/features/revision/practice-review";
import { SavedLessons } from "@/features/notebook/saved-lessons";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback";
import { catalogQueries, coursePath } from "@/lib/catalog";
import { CourseProgress } from "./course-progress";
import { ContinueLearning } from "./continue-learning";
import { WeeklyGoal } from "./weekly-goal";
import { LearningAchievements } from "./learning-achievements";

export function Dashboard() {
  const auth = useAuth();
  const [page, setPage] = useState(0);
  const courses = useQuery(catalogQueries.courses(page));
  if (auth.isPending)
    return (
      <main id="main-content" className="page-container content-page">
        <LoadingState />
      </main>
    );
  if (!auth.user && auth.error)
    return (
      <main id="main-content" className="page-container content-page">
        <ErrorState error={auth.error} retry={() => void auth.refetch()} />
      </main>
    );
  if (!auth.user)
    return (
      <main id="main-content" className="page-container dashboard-page">
        <div className="dashboard-heading">
          <h1>Góc học tập của bạn</h1>
          <p>Đăng nhập để xem tiến độ và tiếp nối bài đang học.</p>
          <Link
            className="button button-primary"
            href="/login?returnTo=%2Fdashboard"
          >
            Đăng nhập <ArrowRight size={17} />
          </Link>
        </div>
      </main>
    );
  return (
    <main id="main-content" className="page-container dashboard-page">
      <div className="dashboard-heading">
        <div>
          <h1>Góc học tập</h1>
          <p>Theo dõi tiến độ và quay lại bài học đang dở.</p>
        </div>
        <Link href="/account" className="button button-secondary">
          <MailCheck size={17} />
          Tài khoản của bạn
        </Link>
      </div>
      <div className="dashboard-overview">
        <ContinueLearning showEmpty />
        <VerificationNotice />
      </div>
      <WeeklyGoal key={auth.user.id} userId={auth.user.id} />
      <LearningAchievements
        key={`achievements-${auth.user.id}`}
        userId={auth.user.id}
      />
      <nav
        className="dashboard-learning-actions"
        aria-label="Hoạt động học tập"
      >
        <Link href="/roadmaps">
          <Route size={22} aria-hidden="true" />
          <span>
            <strong>Lộ trình học</strong>
            <small>Mở bài theo thứ tự của khóa</small>
          </span>
          <ArrowRight size={17} aria-hidden="true" />
        </Link>
        <Link href="/practice">
          <Code2 size={22} aria-hidden="true" />
          <span>
            <strong>Thực hành Python</strong>
            <small>Làm bài và xem kết quả chấm</small>
          </span>
          <ArrowRight size={17} aria-hidden="true" />
        </Link>
      </nav>
      <PracticeReview key={auth.user.id} userId={auth.user.id} />
      <SavedLessons key={auth.user.id} userId={auth.user.id} />
      <div className="section-heading dashboard-courses-heading">
        <div>
          <h2>Tiến độ theo khóa học</h2>
          <p>Quay lại kiến thức đã học hoặc bắt đầu một chủ đề mới.</p>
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
        <div className="dashboard-course-list">
          {courses.data.items.map((course) => (
            <section className="dashboard-course" key={course.slug}>
              <div className="dashboard-course-main">
                <span className="dashboard-course-icon">
                  <BookOpen size={23} />
                </span>
                <div>
                  <h3>
                    <Link href={coursePath(course.slug)}>{course.title}</Link>
                  </h3>
                  <p>{course.summary}</p>
                </div>
                <Link
                  href={coursePath(course.slug)}
                  className="icon-button"
                  aria-label={`Mở khóa ${course.title}`}
                >
                  <ArrowRight size={19} />
                </Link>
              </div>
              <CourseProgress courseSlug={course.slug} />
            </section>
          ))}
        </div>
      ) : (
        <EmptyState title="Khóa học đang được chuẩn bị">
          Nội dung đã xuất bản sẽ xuất hiện tại đây.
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
  );
}
