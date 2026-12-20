export function secondsUntilQuotaReset(resetAt: string, now: number) {
  const resetAtMs = Date.parse(resetAt);
  if (!Number.isFinite(resetAtMs)) return 0;
  return Math.max(0, Math.ceil((resetAtMs - now) / 1000));
}

export function submissionRateLabel(
  remaining: number,
  limit: number,
  windowSeconds: number,
) {
  const windowLabel =
    windowSeconds === 60 ? "trong phút này" : `trong ${windowSeconds} giây này`;
  return `Còn ${remaining}/${limit} lượt nộp ${windowLabel}.`;
}

export function pendingSubmissionLabel(current: number, limit: number) {
  return `${current}/${limit} bài đang chờ chấm.`;
}
