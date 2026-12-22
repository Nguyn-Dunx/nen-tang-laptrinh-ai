"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ErrorState, LoadingState } from "@/components/feedback";
import { ApiError, api } from "@/lib/api/client";
import {
  levelLabel,
  ownRoadmapPath,
  publicRoadmapPath,
  type PlacementAttempt,
  type PlacementAttemptPage,
  type PublishedLearningPath,
  type PublishedPlacement,
} from "./learning-path-api";
import styles from "./roadmap.module.css";

export function PlacementForm({
  path,
  userId,
  goTo,
}: {
  path: PublishedLearningPath;
  userId: number;
  goTo: (nodeId: string) => void;
}) {
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [selected, select] = useState<Record<string, string>>({});
  const endpoint = ownRoadmapPath(path.id) + "/placement-attempts";
  const historyKey = ["placement-history", userId, path.id];
  const latest = useQuery({
    queryKey: historyKey,
    queryFn: ({ signal }) =>
      api.get<PlacementAttemptPage>(endpoint + "?size=1", { signal }),
  });
  const questions = useQuery({
    queryKey: ["learning-path-public", path.slug, "placement", path.version],
    queryFn: ({ signal }) =>
      api.get<PublishedPlacement>(publicRoadmapPath(path.slug) + "/placement", {
        signal,
      }),
    enabled: open,
    staleTime: 0,
  });
  const submit = useMutation({
    mutationFn: (attempt: PublishedPlacement) =>
      api.post<PlacementAttempt>(endpoint, {
        version: attempt.version,
        answers: attempt.questions.map(({ id }) => ({
          questionId: id,
          choiceId: selected[id],
        })),
      }),
    onSuccess: () => {
      setOpen(false);
      select({});
      void client.invalidateQueries({ queryKey: historyKey });
    },
  });
  const result = submit.data ?? latest.data?.items[0];
  const start =
    result?.version === path.version
      ? path.nodes.find(
          ({ id, available }) => id === result.startNodeId && available,
        )
      : undefined;
  return (
    <section className={styles.form} aria-labelledby="path-placement-title">
      <h2 id="path-placement-title">Bài kiểm tra đầu vào</h2>
      {result && (
        <div className={styles.form}>
          <p role="status">
            Kết quả {result.percent}% · Đề xuất{" "}
            {levelLabel(result.recommendedLevel)}
          </p>
          <p>
            {result.version !== path.version
              ? "Kết quả này thuộc phiên bản trước. Hãy làm lại để nhận gợi ý cho lộ trình hiện tại."
              : start
                ? `Dựa trên số câu trả lời đúng, bạn có thể bắt đầu ở bước “${start.title}”.`
                : "Điểm số gợi ý cấp học phù hợp. Hãy chọn một bước khả dụng ở cấp được đề xuất trong lộ trình."}
          </p>
          {start && (
            <button
              className="button button-secondary"
              type="button"
              onClick={() => {
                goTo(start.id);
                requestAnimationFrame(() =>
                  document.getElementById("roadmap-selected-step")?.focus(),
                );
              }}
            >
              Chọn nút bắt đầu
            </button>
          )}
        </div>
      )}
      {!open && (
        <button
          type="button"
          className="button button-primary"
          onClick={() => {
            submit.reset();
            setOpen(true);
          }}
        >
          {result ? "Làm lại bài đầu vào" : "Làm bài kiểm tra đầu vào"}
        </button>
      )}
      {open && questions.isPending && (
        <LoadingState label="Đang tải câu hỏi…" />
      )}
      {questions.isError && open && (
        <ErrorState
          error={questions.error}
          retry={() => void questions.refetch()}
        />
      )}
      {submit.isError && (
        <ErrorState
          error={submit.error}
          retry={
            submit.error instanceof ApiError && submit.error.status === 409
              ? () => {
                  submit.reset();
                  select({});
                  void client.invalidateQueries({
                    queryKey: ["learning-path-public", path.slug],
                  });
                }
              : undefined
          }
        />
      )}
      {open && questions.data && (
        <form
          className={styles.form}
          onSubmit={(event) => {
            event.preventDefault();
            submit.mutate(questions.data);
          }}
        >
          <p role="status">
            Đã trả lời{" "}
            {questions.data.questions.filter(({ id }) => selected[id]).length}/
            {questions.data.questions.length} câu
          </p>
          {questions.data.questions.map((question, index) => (
            <fieldset key={question.id}>
              <legend>
                Câu {index + 1}/{questions.data.questions.length} ·{" "}
                {question.prompt}
              </legend>
              {question.choices.map((choice) => (
                <label key={choice.id} style={{ display: "block" }}>
                  <input
                    type="radio"
                    name={question.id}
                    value={choice.id}
                    required
                    checked={selected[question.id] === choice.id}
                    onChange={() =>
                      select((previous) => ({
                        ...previous,
                        [question.id]: choice.id,
                      }))
                    }
                  />{" "}
                  {choice.label}
                </label>
              ))}
            </fieldset>
          ))}
          <button
            className="button button-primary"
            disabled={
              submit.isPending ||
              !questions.data.questions.every(({ id }) => selected[id])
            }
          >
            Nộp bài đầu vào
          </button>
        </form>
      )}
    </section>
  );
}
