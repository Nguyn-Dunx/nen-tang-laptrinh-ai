"use client";

import type { SubmissionQuotaState } from "./use-submission-quota";
import {
  pendingSubmissionLabel,
  submissionRateLabel,
} from "./submission-quota";

export function SubmissionQuotaView({
  quota,
}: {
  quota: SubmissionQuotaState;
}) {
  if (!quota.visible) return null;

  const rate = quota.data?.rate;
  const pending = quota.data?.pending;
  const status =
    quota.rateLimited && rate
      ? `Bạn đã dùng hết ${rate.limit} lượt nộp trong cửa sổ này.`
      : quota.rateLimited
        ? "Bạn đã chạm giới hạn tần suất nộp bài."
        : quota.pendingLimitReached && pending
          ? `Đang có ${pending.current}/${pending.limit} bài chờ chấm. Hãy đợi một bài chấm xong.`
          : null;

  return (
    <div className="sandbox-quota" aria-label="Hạn mức nộp bài">
      {rate && (
        <p aria-live="off">
          {submissionRateLabel(rate.remaining, rate.limit, rate.windowSeconds)}
        </p>
      )}
      {pending && pending.current > 0 && (
        <p aria-live="off">
          {pendingSubmissionLabel(pending.current, pending.limit)}
        </p>
      )}
      {status && (
        <p className="sandbox-quota-status" role="status" aria-live="polite">
          {status}
        </p>
      )}
      {quota.rateLimited && quota.countdownSeconds !== null && (
        <p aria-live="off">
          Có thể nộp lại sau{" "}
          <span>{quota.countdownSeconds.toLocaleString("vi-VN")}</span> giây.
        </p>
      )}
    </div>
  );
}
