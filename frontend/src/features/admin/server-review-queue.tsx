"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { ErrorState, LoadingState } from "@/components/feedback";
import { Markdown } from "@/components/markdown";
import { PageNavigation } from "@/components/page-navigation";
import { useAuth } from "@/features/auth/use-auth";
import {
  lessonDraftPath,
  reviewPath,
  reviewStatus,
  type EditorialDecision,
  type EditorialReview,
  type EditorialReviewDetail,
  type EditorialReviewPage,
  type LessonDraft,
} from "@/features/content/editorial-api";
import { api } from "@/lib/api/client";
import { lessonPath } from "@/lib/catalog";
import { AdminError } from "./admin-shared";

const statuses = [
  "IN_REVIEW",
  "APPROVED",
  "CHANGES_REQUESTED",
  "PUBLISHED",
] as const;

export function ServerReviewQueue() {
  const { user } = useAuth();
  if (user?.role !== "ADMIN") return null;
  return <Queue key={user.id} userId={user.id} />;
}

function Queue({ userId }: { userId: number }) {
  const [status, setStatus] = useState<EditorialReview["status"]>("IN_REVIEW");
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<number>();
  const queue = useQuery({
    queryKey: ["editorial", userId, "queue", status, page],
    queryFn: ({ signal }) =>
      api.get<EditorialReviewPage>(
        "/admin/review-queue?" +
          new URLSearchParams({ status, page: String(page) }),
        { signal },
      ),
  });
  const detail = useQuery({
    queryKey: ["editorial", userId, "review", selected],
    queryFn: ({ signal }) =>
      api.get<EditorialReviewDetail>(reviewPath(selected!), { signal }),
    enabled: Boolean(selected),
  });
  return (
    <div className="admin-stack">
      <section
        className="panel admin-form"
        aria-labelledby="server-review-queue"
      >
        <h2 id="server-review-queue">Hàng đợi duyệt bài học</h2>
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
        {queue.isPending && <LoadingState label="Đang tải hàng đợi…" />}
        {queue.isError && (
          <ErrorState error={queue.error} retry={() => void queue.refetch()} />
        )}
        {queue.data && (
          <>
            {queue.data.items.length ? (
              <ul className="admin-lesson-list">
                {queue.data.items.map((item) => (
                  <li key={item.id}>
                    <button
                      className="button button-secondary"
                      type="button"
                      aria-pressed={selected === item.id}
                      onClick={() => setSelected(item.id)}
                    >
                      {item.title} · Phiên bản {item.revision}
                    </button>
                    <span className="muted">{item.courseSlug}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p>Chưa có bài học ở trạng thái này.</p>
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
  return (
    <section className="admin-grid" aria-label="Chi tiết bản gửi duyệt">
      <article className="panel">
        <h2>{review.title}</h2>
        <p>
          {reviewStatus[review.status]} · Phiên bản {review.revision}
        </p>
        <Markdown allowImages={false}>{detail.bodyMarkdown}</Markdown>
        {detail.publicLesson && (
          <details>
            <summary>Đối chiếu bản đang công khai</summary>
            <Link
              className="text-link"
              href={lessonPath(review.courseSlug, review.lessonSlug)}
            >
              Mở bài công khai
            </Link>
            <Markdown allowImages={false}>
              {detail.publicLesson.bodyMarkdown}
            </Markdown>
          </details>
        )}
      </article>
      <div className="admin-stack">
        <section className="panel admin-form">
          <h2>Quyết định duyệt</h2>
          {(canApprove || canPublish) && (
            <label className="form-field">
              <span>Nhận xét cho tác giả</span>
              <textarea
                className="input"
                maxLength={1500}
                rows={4}
                value={comment}
                onChange={({ target }) => setComment(target.value)}
              />
            </label>
          )}
          <AdminError error={change.error ?? current.error} />
          {notice && <p role="status">{notice}</p>}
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
                Khôi phục phiên bản
              </button>
            )}
          </div>
        </section>
        {detail.decisions.length > 0 && (
          <section className="panel">
            <h2>Lịch sử quyết định</h2>
            <ol>
              {detail.decisions.map((event, index) => (
                <li key={event.decidedAt + "-" + index}>
                  {reviewStatus[event.status]} ·{" "}
                  {new Date(event.decidedAt).toLocaleString("vi-VN")}
                  {event.comment && <p>{event.comment}</p>}
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>
    </section>
  );
}
