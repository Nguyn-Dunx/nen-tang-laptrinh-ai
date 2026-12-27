import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";

export function useAvailability(userId?: number) {
  return useQuery({
    queryKey: ["learning-availability", userId],
    enabled: !!userId,
    staleTime: 30000,
    refetchInterval: 60000,
    retry: false,
    queryFn: ({ signal }) =>
      api.get<components["schemas"]["LearningAvailability"]>(
        "/me/learning/availability",
        { signal, timeoutMs: 5000 },
      ),
  });
}
