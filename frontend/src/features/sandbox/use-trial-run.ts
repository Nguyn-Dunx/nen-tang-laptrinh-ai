"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { ApiError, api } from "@/lib/api/client";
import type { TrialRunReceipt, TrialRunView } from "@/lib/api/types";
import { isTrialRunPending } from "./trial-run-status";

type ActiveTrialRun = {
  id: number;
  ownerId: number;
  source: string;
  watchStartedAt: number;
};

const WATCH_DURATION_MS = 30_000;

export function useTrialRun(exerciseId: number, userId: number | undefined) {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<ActiveTrialRun | null>(null);
  const [timedOut, setTimedOut] = useState(false);
  const runLock = useRef(false);
  const active = selected?.ownerId === userId ? selected : null;
  const trialRun = useQuery({
    queryKey: ["trial-run", userId, active?.id],
    queryFn: ({ signal }) =>
      api.get<TrialRunView>(`/trial-runs/${active!.id}`, { signal }),
    enabled: Boolean(userId && active),
    refetchOnWindowFocus: false,
    retry: false,
    refetchInterval: (query) => {
      if (
        !active ||
        query.state.error ||
        (query.state.data && !isTrialRunPending(query.state.data.status)) ||
        Date.now() - active.watchStartedAt >= WATCH_DURATION_MS
      )
        return false;
      return 1000;
    },
  });

  const create = useMutation({
    mutationFn: (source: string) =>
      api.post<TrialRunReceipt>(`/exercises/${exerciseId}/trial-runs`, {
        language: "python",
        source_code: source,
      }),
    onSuccess: (receipt, source) => {
      if (!userId) return;
      setTimedOut(false);
      setSelected({
        id: receipt.trial_run_id,
        ownerId: userId,
        source,
        watchStartedAt: Date.now(),
      });
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 401) {
        void queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
      }
    },
  });

  useEffect(() => {
    if (
      !active ||
      (trialRun.data && !isTrialRunPending(trialRun.data.status)) ||
      trialRun.isError
    )
      return;
    const timer = window.setTimeout(
      () => setTimedOut(true),
      Math.max(0, active.watchStartedAt + WATCH_DURATION_MS - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [active, trialRun.data, trialRun.isError]);

  async function run(source: string) {
    if (!userId || runLock.current || create.isPending || pending) return;
    runLock.current = true;
    try {
      await create.mutateAsync(source);
    } catch {
      // The mutation error is rendered beside the run controls.
    } finally {
      runLock.current = false;
    }
  }

  function checkAgain() {
    if (!active) return;
    setTimedOut(false);
    setSelected({ ...active, watchStartedAt: Date.now() });
    void trialRun.refetch();
  }

  const pending =
    create.isPending ||
    Boolean(
      active &&
      (trialRun.isPending ||
        (trialRun.data && isTrialRunPending(trialRun.data.status))),
    );

  return {
    active,
    create,
    trialRun,
    run,
    checkAgain,
    pending,
    timedOut,
  };
}
