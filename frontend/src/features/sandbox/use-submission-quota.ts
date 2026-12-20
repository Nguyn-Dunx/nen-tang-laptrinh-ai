"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { ApiError, api } from "@/lib/api/client";
import type { SubmissionQuota } from "@/lib/api/types";
import { secondsUntilQuotaReset } from "./submission-quota";

export type SubmissionQuotaState = {
  data: SubmissionQuota | undefined;
  visible: boolean;
  rateLimited: boolean;
  pendingLimitReached: boolean;
  blocked: boolean;
  countdownSeconds: number | null;
};

export function useSubmissionQuota(
  userId: number | undefined,
  submissionError: unknown,
): SubmissionQuotaState {
  const {
    data: quotaData,
    isError: quotaIsError,
    isFetching: quotaIsFetching,
    refetch,
  } = useQuery({
    queryKey: ["submission-quota", userId],
    queryFn: ({ signal }) =>
      api.get<SubmissionQuota>("/submissions/quota", { signal }),
    enabled: Boolean(userId),
    refetchOnWindowFocus: true,
    retry: false,
  });
  const [now, setNow] = useState(0);
  const [clockReady, setClockReady] = useState(false);
  const lastRefreshedReset = useRef<string | null>(null);
  const fallbackResetAt =
    submissionError instanceof ApiError &&
    submissionError.status === 429 &&
    submissionError.code === "RATE_LIMITED"
      ? submissionError.retryAfterAt
      : undefined;
  const data = quotaIsError ? undefined : quotaData;
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setNow(Date.now());
      setClockReady(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const fallbackSeconds =
    clockReady && userId && fallbackResetAt !== undefined
      ? Math.max(0, Math.ceil((fallbackResetAt - now) / 1000))
      : null;
  const fallbackRateLimit = Boolean(
    userId && !data && fallbackSeconds !== null && fallbackSeconds > 0,
  );
  const rateLimited = data?.rate.remaining === 0 || fallbackRateLimit;
  const pendingLimitReached = Boolean(
    data && data.pending.current >= data.pending.limit,
  );
  const countdownSeconds =
    data?.rate.remaining === 0 && clockReady
      ? secondsUntilQuotaReset(data.rate.resetAt, now)
      : fallbackRateLimit
        ? fallbackSeconds
        : null;
  const resetKey =
    data?.rate.remaining === 0
      ? data.rate.resetAt
      : fallbackRateLimit && fallbackResetAt !== undefined
        ? String(fallbackResetAt)
        : null;
  const isTicking =
    data?.rate.remaining === 0 ||
    (clockReady &&
      !data &&
      fallbackResetAt !== undefined &&
      now < fallbackResetAt);

  useEffect(() => {
    if (!isTicking) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [isTicking]);

  useEffect(() => {
    if (!rateLimited) lastRefreshedReset.current = null;
  }, [rateLimited]);

  useEffect(() => {
    if (
      !userId ||
      !resetKey ||
      countdownSeconds !== 0 ||
      quotaIsFetching ||
      lastRefreshedReset.current === resetKey
    )
      return;
    lastRefreshedReset.current = resetKey;
    void refetch();
  }, [countdownSeconds, quotaIsFetching, refetch, resetKey, userId]);

  return {
    data,
    visible: Boolean(userId && data) || fallbackRateLimit,
    rateLimited,
    pendingLimitReached,
    blocked: rateLimited || pendingLimitReached,
    countdownSeconds,
  };
}
