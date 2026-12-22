"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowUpRight,
  BookOpen,
  Clock,
  Columns2,
  FileText,
  GitCompareArrows,
  RotateCcw,
  User,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ErrorState, LoadingState } from "@/components/feedback";
import { Markdown } from "@/components/markdown";
import { PageNavigation } from "@/components/page-navigation";
import { useAuth } from "@/features/auth/use-auth";
import {
  formatEditorialTimestamp,
  lessonDraftPath,
  reviewPath,
  reviewQueuePath,
  reviewStatus,
  type AuthorCourse,
  type AuthorCoursePage,
  type EditorialDecision,
  type EditorialReview,
  type EditorialReviewDetail,
  type EditorialReviewPage,
  type LessonDraft,
} from "@/features/content/editorial-api";
import { api } from "@/lib/api/client";
import { lessonPath } from "@/lib/catalog";
import { AdminError } from "./admin-shared";
import { ContentDiff } from "./content-diff";
import styles from "./admin-content-review.module.css";

const statuses = [
  "IN_REVIEW",
  "APPROVED",
  "CHANGES_REQUESTED",
  "PUBLISHED",
] as const;

const statusPillClass: Record<EditorialReview["status"], string> = {
  IN_REVIEW: styles.statusInReview,
  APPROVED: styles.statusApproved,
  CHANGES_REQUESTED: styles.statusChangesRequested,
  PUBLISHED: styles.statusPublished,
};

const statusGuidance: Record<EditorialReview["status"], string> = {
  IN_REVIEW:
    "Kiểm tra nội dung bài học, sau đó duyệt để chuẩn bị xuất bản hoặc gửi nhận xét yêu cầu tác giả chỉnh sửa.",
  APPROVED:
    "Bản gửi duyệt này đã được chấp thuận. Nhấn xuất bản để đưa nội dung lên trang học viên hoặc yêu cầu chỉnh sửa thêm.",
  CHANGES_REQUESTED:
    "Đã trả về cho tác giả chỉnh sửa. Khi tác giả gửi phiên bản mới, bản đó sẽ xuất hiện ở mục Chờ duyệt.",
  PUBLISHED:
    "Phiên bản này đã xuất bản công khai. Có thể khôi phục nếu cần quay về nội dung của phiên bản này.",
};

async function fetchAllEditorialCourses(
  signal?: AbortSignal,
): Promise<AuthorCourse[]> {
  const first = await api.get<AuthorCoursePage>(
    "/author/courses?page=0&size=50",
    { signal },
  );
  const items = [...first.items];
  const totalPages = Math.ceil(first.totalElements / Math.max(first.size, 1));
  for (let currentPage = 1; currentPage < totalPages; currentPage += 1) {
    const next = await api.get<AuthorCoursePage>(
      `/author/courses?page=${currentPage}&size=50`,
      { signal },
    );
    items.push(...next.items);
  }
  return items;
}

export function ServerReviewQueue() {
  const { user } = useAuth();
  if (user?.role !== "ADMIN") return null;
  return <Queue key={user.id} userId={user.id} />;
}

function Queue({ userId }: { userId: number }) {
  const [status, setStatus] = useState<EditorialReview["status"]>("IN_REVIEW");
  const [courseId, setCourseId] = useState<number | undefined>();
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<number>();

  const courses = useQuery({
    queryKey: ["editorial", userId, "admin-filter-courses"],
    queryFn: ({ signal }) => fetchAllEditorialCourses(signal),
  });

  const queue = useQuery({
    queryKey: ["editorial", userId, "queue", status, courseId ?? null, page],
    queryFn: ({ signal }) =>
      api.get<EditorialReviewPage>(
        reviewQueuePath({ status, courseId, page }),
        { signal },
      ),
  });

  const detail = useQuery({
    queryKey: ["editorial", userId, "review", selected],
    queryFn: ({ signal }) =>
      api.get<EditorialReviewDetail>(reviewPath(selected!), { signal }),
    enabled: Boolean(selected),
  });

  const selectedCourse = courses.data?.find(
    (course) => course.courseId === courseId,
  );

  return (
    <div className="admin-stack">
      <section
        className="panel admin-form"
        aria-labelledby="server-review-queue"
      >
        <div className={styles.queueHeader}>
          <h2 id="server-review-queue">Hàng đợi duyệt bài học</h2>
          {queue.data && (
            <span className="status-badge">
              {queue.data.totalElements} bản gửi duyệt
            </span>
          )}
        </div>

        <div className={styles.filterBar}>
          <label className="form-field">
            <span>Trạng thái duyệt</span>
            <select
              className="input"
              value={status}
              onChange={({ target }) => {
                setStatus(target.value as EditorialReview["status"]);
                setPage(0);
                setSelected(undefined);
              }}
            >
              {statuses.map((item) => (
                <option key={item} value={item}>
                  {reviewStatus[item]}
                </option>
              ))}
            </select>
          </label>
          <label className="form-field">
            <span>Khóa học</span>
            <select
              className="input"
              value={courseId ?? ""}
              disabled={courses.isPending}
              onChange={({ target }) => {
                setCourseId(Number(target.value) || undefined);
                setPage(0);
                setSelected(undefined);
              }}
            >
              <option value="">Tất cả khóa học</option>
              {courses.data?.map((course) => (
                <option key={course.courseId} value={course.courseId}>
                  {course.title} (/{course.slug})
                </option>
              ))}
            </select>
          </label>
        </div>

        {(courseId !== undefined || courses.isError) && (
          <div className={styles.filterNotice}>
            {courses.isError ? (
              <span>Chưa tải được danh sách khóa để lọc.</span>
            ) : (
              <span>
                Đang lọc theo khóa{" "}
                <strong>{selectedCourse?.title ?? `#${courseId}`}</strong>
              </span>
            )}
            {courseId !== undefined && (
              <button
                type="button"
                className="button button-secondary"
                onClick={() => {
                  setCourseId(undefined);
                  setPage(0);
                  setSelected(undefined);
                }}
              >
                Hiện tất cả khóa học
              </button>
            )}
          </div>
        )}

        {queue.isPending && <LoadingState label="Đang tải hàng đợi…" />}
        {queue.isError && (
          <ErrorState error={queue.error} retry={() => void queue.refetch()} />
        )}
        {queue.data && (
          <>
            {queue.data.items.length ? (
              <ul className={styles.queueList}>
                {queue.data.items.map((item) => (
                  <li key={item.id}>
                    <button
                      className={styles.queueItem}
                      type="button"
                      aria-pressed={selected === item.id}
                      onClick={() => setSelected(item.id)}
                    >
                      <span className={styles.queueItemTop}>
                        <strong className={styles.queueTitle}>
                          {item.title} · Phiên bản {item.revision}
                        </strong>
                        <span
                          className={`${styles.statusPill} ${statusPillClass[item.status]}`}
                        >
                          {reviewStatus[item.status]}
                        </span>
                      </span>
                      <span className={styles.queueMeta}>
                        <span
                          className={`${styles.metaChunk} ${styles.monoSlug}`}
                        >
                          <BookOpen size={13} aria-hidden="true" />/
                          {item.courseSlug}/{item.lessonSlug}
                        </span>
                        <span className={styles.metaChunk}>
                          <User size={13} aria-hidden="true" />
                          {item.authorEmail}
                        </span>
                        <span className={styles.metaChunk}>
                          <Clock size={13} aria-hidden="true" />
                          <time dateTime={item.submittedAt}>
                            {formatEditorialTimestamp(item.submittedAt)}
                          </time>
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <div className={styles.emptyQueue}>
                <p>
                  {courseId !== undefined
                    ? "Không có bài học nào khớp khóa học và trạng thái đã chọn."
                    : "Chưa có bài học ở trạng thái này."}
                </p>
                {courseId !== undefined && (
                  <button
                    type="button"
                    className="button button-secondary"
                    onClick={() => {
                      setCourseId(undefined);
                      setPage(0);
                      setSelected(undefined);
                    }}
                  >
                    Xóa bộ lọc khóa học
                  </button>
                )}
              </div>
            )}
            <PageNavigation
              {...queue.data}
              onPage={(next) => {
                setPage(next);
                setSelected(undefined);
              }}
            />
          </>
        )}
      </section>

      {selected && detail.isPending ? (
        <LoadingState label="Đang tải bản đã gửi…" />
      ) : null}
      {detail.isError && (
        <ErrorState error={detail.error} retry={() => void detail.refetch()} />
      )}
      {detail.data && (
        <Review
          key={detail.data.review.id}
          detail={detail.data}
          userId={userId}
          open={setSelected}
        />
      )}
    </div>
  );
}

function Review({
  detail,
  userId,
  open,
}: {
  detail: EditorialReviewDetail;
  userId: number;
  open: (id: number) => void;
}) {
  const { review } = detail;
  const [comment, setComment] = useState("");
  const [notice, setNotice] = useState("");
  const [viewMode, setViewMode] = useState<"submitted" | "compare" | "diff">(
    "submitted",
  );
  const queryClient = useQueryClient();
  const current = useQuery({
    queryKey: ["editorial", userId, "draft", review.draftId],
    queryFn: ({ signal }) =>
      api.get<LessonDraft>(lessonDraftPath(review.draftId), { signal }),
    enabled: review.status === "PUBLISHED",
  });

  type Action = "APPROVE" | "REQUEST_CHANGES" | "publish" | "restore";
  const change = useMutation({
    mutationFn: (action: Action) => {
      const path = reviewPath(review.id);
      if (action === "publish")
        return api.post<EditorialReview>(path + "/publication");
      if (action === "restore") {
        return api.post<EditorialReview>(path + "/restorations", {
          revision: current.data!.revision,
        });
      }
      const decision: EditorialDecision = {
        decision: action,
        comment: comment.trim(),
      };
      return api.post<EditorialReview>(path + "/decisions", decision);
    },
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ["editorial"] });
      void queryClient.invalidateQueries({
        queryKey: ["course", updated.courseSlug],
      });
      void queryClient.invalidateQueries({
        queryKey: ["lesson", updated.courseSlug, updated.lessonSlug],
      });
      setComment("");
      setNotice(reviewStatus[updated.status]);
      if (updated.id !== review.id) open(updated.id);
    },
  });

  const canApprove = review.status === "IN_REVIEW";
  const canPublish = review.status === "APPROVED";
  const canCompare = Boolean(detail.publicLesson);
  const isComparing = canCompare && viewMode === "compare";
  const isDiffing = canCompare && viewMode === "diff";

  return (
    <section
      className={styles.reviewWorkspace}
      aria-label="Chi tiết bản gửi duyệt"
    >
      <header className={`panel ${styles.reviewSummaryCard}`}>
        <div className={styles.reviewSummaryHead}>
          <h2>{review.title}</h2>
          <div className={styles.reviewBadges}>
            <span
              className={`${styles.statusPill} ${statusPillClass[review.status]}`}
            >
              {reviewStatus[review.status]}
            </span>
            <span className={styles.versionBadge}>
              Phiên bản {review.revision}
            </span>
          </div>
        </div>
        <dl className={styles.metaGrid}>
          <div>
            <dt>Khóa học / Bài học</dt>
            <dd className={styles.monoSlug}>
              /{review.courseSlug}/{review.lessonSlug}
            </dd>
          </div>
          <div>
            <dt>Tác giả gửi duyệt</dt>
            <dd>{review.authorEmail}</dd>
          </div>
          <div>
            <dt>Gửi duyệt lúc</dt>
            <dd>
              <time dateTime={review.submittedAt}>
                {formatEditorialTimestamp(review.submittedAt)}
              </time>
            </dd>
          </div>
          {review.decidedAt && (
            <div>
              <dt>Cập nhật quyết định</dt>
              <dd>
                <time dateTime={review.decidedAt}>
                  {formatEditorialTimestamp(review.decidedAt)}
                </time>
              </dd>
            </div>
          )}
          {review.publishedAt && (
            <div>
              <dt>Xuất bản lúc</dt>
              <dd>
                <time dateTime={review.publishedAt}>
                  {formatEditorialTimestamp(review.publishedAt)}
                </time>
              </dd>
            </div>
          )}
          {detail.publicLesson && (
            <div>
              <dt>Bản đang công khai</dt>
              <dd>
                <Link
                  className="text-link"
                  href={lessonPath(review.courseSlug, review.lessonSlug)}
                >
                  Mở bài công khai
                  <ArrowUpRight size={14} aria-hidden="true" />
                </Link>
              </dd>
            </div>
          )}
        </dl>
      </header>

      <div className={styles.detailGrid} data-compare={isComparing}>
        <article className={`panel ${styles.contentPanel}`}>
          <div className={styles.contentToolbar}>
            <p className={styles.contentStateNote}>
              {detail.publicLesson
                ? `Đã có bản công khai (cập nhật ${formatEditorialTimestamp(detail.publicLesson.publishedAt)}).`
                : "Bài học mới — chưa có bản đang công khai."}
            </p>
            {detail.publicLesson && (
              <div
                className={styles.modeToggle}
                role="group"
                aria-label="Chế độ xem nội dung"
              >
                <button
                  type="button"
                  aria-pressed={!isComparing}
                  onClick={() => setViewMode("submitted")}
                >
                  <FileText size={15} aria-hidden="true" />
                  Bản gửi duyệt
                </button>
                <button
                  type="button"
                  aria-pressed={isComparing}
                  onClick={() => setViewMode("compare")}
                >
                  <Columns2 size={15} aria-hidden="true" />
                  So sánh với bản công khai
                </button>
                <button
                  type="button"
                  aria-pressed={isDiffing}
                  onClick={() => setViewMode("diff")}
                >
                  <GitCompareArrows size={15} aria-hidden="true" />
                  Khác biệt
                </button>
              </div>
            )}
          </div>

          {isDiffing && detail.publicLesson ? (
            <ContentDiff
              oldTitle={detail.publicLesson.title}
              newTitle={review.title}
              oldText={detail.publicLesson.bodyMarkdown}
              newText={detail.bodyMarkdown}
            />
          ) : isComparing && detail.publicLesson ? (
            <div className={styles.compareGrid}>
              <section
                className={styles.comparePane}
                aria-label="Bản đang công khai"
              >
                <header className={styles.comparePaneHeader}>
                  <strong>Bản đang công khai</strong>
                  <span>
                    {detail.publicLesson.title} ·{" "}
                    {formatEditorialTimestamp(detail.publicLesson.publishedAt)}
                  </span>
                </header>
                <Markdown allowImages={false}>
                  {detail.publicLesson.bodyMarkdown}
                </Markdown>
              </section>
              <section
                className={styles.comparePane}
                aria-label="Bản gửi duyệt"
              >
                <header className={styles.comparePaneHeader}>
                  <strong>Bản gửi duyệt</strong>
                  <span>
                    {review.title} · Phiên bản {review.revision}
                  </span>
                </header>
                <Markdown allowImages={false}>{detail.bodyMarkdown}</Markdown>
              </section>
            </div>
          ) : (
            <div className={styles.markdownMeasure}>
              <Markdown allowImages={false}>{detail.bodyMarkdown}</Markdown>
            </div>
          )}
        </article>

        <div className="admin-stack">
          <section
            className="panel admin-form"
            aria-labelledby="review-decision-heading"
          >
            <h2 id="review-decision-heading">Quyết định duyệt</h2>
            <p className={styles.decisionHint}>
              {statusGuidance[review.status]}
            </p>
            {(canApprove || canPublish) && (
              <div className="form-field">
                <div className={styles.fieldHeader}>
                  <label htmlFor="review-comment-input">
                    Nhận xét cho tác giả
                  </label>
                  <span className={styles.charCount}>
                    {comment.length} / 1.500
                  </span>
                </div>
                <textarea
                  id="review-comment-input"
                  className="textarea"
                  maxLength={1500}
                  rows={4}
                  placeholder="Ghi rõ điểm cần bổ sung hoặc lưu ý cho tác giả…"
                  value={comment}
                  onChange={({ target }) => setComment(target.value)}
                />
                <small>
                  Bắt buộc khi yêu cầu sửa bài học. Tác giả sẽ xem được nhận xét
                  này trong bàn biên soạn.
                </small>
              </div>
            )}
            <AdminError error={change.error ?? current.error} />
            {notice && (
              <p className="success-message" role="status">
                {notice}
              </p>
            )}
            <div className="admin-markdown-actions">
              {canApprove && (
                <button
                  className="button button-primary"
                  type="button"
                  disabled={change.isPending}
                  onClick={() => change.mutate("APPROVE")}
                >
                  Duyệt bài học
                </button>
              )}
              {(canApprove || canPublish) && (
                <button
                  className="button button-secondary"
                  type="button"
                  disabled={change.isPending || !comment.trim()}
                  onClick={() => change.mutate("REQUEST_CHANGES")}
                >
                  Yêu cầu sửa bài học
                </button>
              )}
              {canPublish && (
                <button
                  className="button button-primary"
                  type="button"
                  disabled={change.isPending}
                  onClick={() => change.mutate("publish")}
                >
                  Xuất bản bài đã duyệt
                </button>
              )}
              {current.data?.status === "PUBLISHED" && (
                <button
                  className="button button-secondary"
                  type="button"
                  disabled={change.isPending}
                  onClick={() => {
                    if (
                      window.confirm(
                        "Xuất bản nội dung từ phiên bản này thành một phiên bản mới?",
                      )
                    )
                      change.mutate("restore");
                  }}
                >
                  <RotateCcw size={15} aria-hidden="true" />
                  Khôi phục phiên bản
                </button>
              )}
            </div>
          </section>

          {detail.decisions.length > 0 && (
            <section className="panel" aria-labelledby="review-history-heading">
              <h2 id="review-history-heading">Lịch sử quyết định</h2>
              <ol className={styles.decisionList}>
                {detail.decisions.map((event, index) => (
                  <li
                    key={event.decidedAt + "-" + index}
                    className={styles.decisionItem}
                  >
                    <div className={styles.decisionItemHead}>
                      <span
                        className={`${styles.statusPill} ${statusPillClass[event.status]}`}
                      >
                        {reviewStatus[event.status]}
                      </span>
                      <time dateTime={event.decidedAt}>
                        {formatEditorialTimestamp(event.decidedAt)}
                      </time>
                    </div>
                    {event.comment && <p>{event.comment}</p>}
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>
      </div>
    </section>
  );
}
