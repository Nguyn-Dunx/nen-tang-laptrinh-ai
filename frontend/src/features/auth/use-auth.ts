"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { ApiError, api, cancelSessionWrites } from "@/lib/api/client";
import type { Account } from "@/lib/api/types";
import { clearSessionDrafts } from "./session-drafts";

export const authQueryKey = ["auth", "me"] as const;
const sessionRevisions = new WeakMap<QueryClient, number>();

export function beginSessionChange(queryClient: QueryClient) {
  cancelSessionWrites();
  const revision = (sessionRevisions.get(queryClient) ?? 0) + 1;
  sessionRevisions.set(queryClient, revision);
  return revision;
}

export async function updateSessionCache(
  queryClient: QueryClient,
  user: Account | null,
  expectedRevision = beginSessionChange(queryClient),
) {
  if (sessionRevisions.get(queryClient) !== expectedRevision) return false;
  const previousUser = queryClient.getQueryData<Account | null>(authQueryKey);
  await queryClient.cancelQueries();
  if (sessionRevisions.get(queryClient) !== expectedRevision) return false;
  cancelSessionWrites();
  clearSessionDrafts(!previousUser?.id && Boolean(user));
  queryClient.removeQueries({
    predicate: (query) => query.queryKey[0] !== "auth",
  });
  queryClient.setQueryData(authQueryKey, user);
  return true;
}

export function useAuth() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const profile = useQuery({
    queryKey: authQueryKey,
    queryFn: async ({ signal }) => {
      try {
        return await api.get<Account>("/auth/me", { signal });
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) {
          const previous = queryClient.getQueryData<Account | null>(
            authQueryKey,
          );
          if (previous) {
            cancelSessionWrites();
            clearSessionDrafts(false);
            queryClient.removeQueries({
              predicate: (query) => query.queryKey[0] !== "auth",
            });
          }
          return null;
        }
        throw error;
      }
    },
    retry: false,
  });

  const logout = useMutation({
    mutationFn: async () => {
      const revision = beginSessionChange(queryClient);
      try {
        await api.post<void>("/auth/logout");
      } catch (error) {
        if (!(error instanceof ApiError && error.status === 401)) throw error;
      }
      const cleared = await updateSessionCache(queryClient, null, revision);
      if (cleared) router.replace("/");
    },
  });

  return {
    user: profile.data,
    isPending: profile.isPending,
    error: profile.error,
    refetch: profile.refetch,
    logout: logout.mutateAsync,
    isLoggingOut: logout.isPending,
    logoutError: logout.error,
  };
}
