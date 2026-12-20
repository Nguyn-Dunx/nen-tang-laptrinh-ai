"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { ApiError, api } from "@/lib/api/client";
import type { SubmissionReceipt, SubmissionView } from "@/lib/api/types";
import { isSubmissionPending } from "./submission-status";

type SelectedSubmission = {
  id: number;
  ownerId: number;
  source?: string;
  watchStartedAt: number;
};

const WATCH_DURATION_MS = 90_000;

export function useSubmission(exerciseId: number, userId: number | undefined) {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<SelectedSubmission | null>(null);
  const [pausedWatch, setPausedWatch] = useState<SelectedSubmission | null>(
    null,
  );
  const [connectedWatch, setConnectedWatch] =
    useState<SelectedSubmission | null>(null);
  const submitLock = useRef(false);
  const active = selected?.ownerId === userId ? selected : null;
  const submission = useQuery({
    queryKey: ["submission", userId, active?.id],
    queryFn: ({ signal }) =>
      api.get<SubmissionView>(`/submissions/${active!.id}`, { signal }),
    enabled: Boolean(userId && active),
    refetchOnWindowFocus: false,
    retry: false,
    refetchInterval: (query) => {
      if (
        !active ||
        connectedWatch === active ||
        query.state.error ||
        Date.now() - active.watchStartedAt >= WATCH_DURATION_MS
      )
        return false;
      if (query.state.data && !isSubmissionPending(query.state.data.status))
        return false;
      return Date.now() - active.watchStartedAt < 15_000 ? 1500 : 4000;
    },
  });

  const create = useMutation({
    mutationFn: (source: string) =>
      api.post<SubmissionReceipt>(`/exercises/${exerciseId}/submissions`, {
        language: "python",
        source_code: source,
      }),
    onSuccess: (receipt, source) => {
      if (!userId) return;
      setSelected({
        id: receipt.submission_id,
        ownerId: userId,
        source,
        watchStartedAt: Date.now(),
      });
      void queryClient.invalidateQueries({
        queryKey: ["submissions", userId, exerciseId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["submission-quota", userId],
      });
    },
    onError: (error) => {
      if (error instanceof ApiError) {
        if (error.status === 429 && userId) {
          void queryClient.invalidateQueries({
            queryKey: ["submission-quota", userId],
          });
        }
        if (error.status === 401) {
          void queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
        }
      }
    },
  });

  const gradingPending = Boolean(
    submission.data && isSubmissionPending(submission.data.status),
  );
  useEffect(() => {
    if (
      !active ||
      !gradingPending ||
      !userId ||
      typeof EventSource === "undefined"
    )
      return;
    if (Date.now() - active.watchStartedAt >= WATCH_DURATION_MS) return;
    const key = ["submission", userId, active.id];
    const stream = new EventSource(
      "/api/v1/submissions/" + active.id + "/events",
    );
    function fallback() {
      stream.close();
      setConnectedWatch((previous) => (previous === active ? null : previous));
    }
    stream.addEventListener("status", (event: MessageEvent<string>) => {
      let status: unknown;
      try {
        const update = JSON.parse(event.data) as {
          submission_id?: unknown;
          status?: unknown;
        };
        if (update.submission_id !== active.id) return fallback();
        status = update.status;
      } catch {
        return fallback();
      }
      if (
        typeof status !== "string" ||
        !["QUEUED", "RUNNING", "DONE", "FAILED"].includes(status)
      )
        return fallback();
      if (isSubmissionPending(status)) {
        setConnectedWatch(active);
      } else {
        fallback();
      }
      if (queryClient.getQueryData<SubmissionView>(key)?.status !== status) {
        void queryClient.refetchQueries({
          queryKey: key,
          exact: true,
          type: "active",
        });
      }
    });
    stream.onerror = fallback;
    return () => stream.close();
  }, [active, gradingPending, queryClient, userId]);
  useEffect(() => {
    if (!active || !gradingPending) return;
    const timer = window.setTimeout(
      () => setPausedWatch(active),
      Math.max(0, active.watchStartedAt + WATCH_DURATION_MS - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [active, gradingPending]);

  useEffect(() => {
    if (submission.data && !isSubmissionPending(submission.data.status)) {
      void queryClient.invalidateQueries({
        queryKey: ["submissions", userId, exerciseId],
      });
      if (userId) {
        void queryClient.invalidateQueries({
          queryKey: ["submission-quota", userId],
        });
      }
    }
  }, [submission.data, userId, exerciseId, queryClient]);

  async function submit(source: string) {
    if (
      !userId ||
      submitLock.current ||
      create.isPending ||
      (active && submission.isPending) ||
      (submission.data && isSubmissionPending(submission.data.status))
    )
      return;
    submitLock.current = true;
    try {
      await create.mutateAsync(source);
    } catch {
      // The mutation's error state is shown next to the submit control.
    } finally {
      submitLock.current = false;
    }
  }

  function select(id: number) {
    if (!userId) return;
    create.reset();
    setSelected({ id, ownerId: userId, watchStartedAt: Date.now() });
  }

  function resume() {
    if (!active) return;
    setSelected({ ...active, watchStartedAt: Date.now() });
    void submission.refetch();
  }

  return {
    active,
    submission,
    create,
    submit,
    select,
    resume,
    pending:
      create.isPending ||
      Boolean(active && submission.isPending) ||
      gradingPending,
    watchPaused:
      gradingPending && pausedWatch === active && !submission.isError,
  };
}
