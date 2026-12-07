"use client";

import { useQuery } from "@tanstack/react-query";
import { ErrorReference } from "@/components/error-reference";
import { api, getErrorMessage } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";

export function ReferenceSolution({
  exerciseId,
  userId,
}: {
  exerciseId: number;
  userId: number;
}) {
  const solution = useQuery({
    queryKey: ["reference-solution", userId, exerciseId],
    queryFn: ({ signal }) =>
      api.get<components["schemas"]["ExerciseSolution"]>(
        "/exercises/" + exerciseId + "/solution",
        { signal },
      ),
    enabled: false,
    retry: false,
  });
  return (
    <section className="panel" aria-labelledby="reference-solution">
      <h2 id="reference-solution">Lời giải tác giả</h2>
      {solution.data ? (
        <pre className="submitted-source-code">
          <code>{solution.data.sourceCode}</code>
        </pre>
      ) : (
        <button
          className="button button-secondary"
          type="button"
          disabled={solution.isFetching}
          onClick={() => void solution.refetch()}
        >
          {solution.isFetching
            ? "Đang kiểm tra điều kiện…"
            : "Xem lời giải tác giả"}
        </button>
      )}
      {solution.error && (
        <p role="status">
          {getErrorMessage(solution.error)}{" "}
          <ErrorReference error={solution.error} />
        </p>
      )}
    </section>
  );
}
