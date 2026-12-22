"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ErrorState, LoadingState } from "@/components/feedback";
import { placementDraftKey } from "@/features/auth/session-drafts";
import { ApiError, api } from "@/lib/api/client";
import {
  clearPlacementDraft,
  readPlacementDraft,
  savePlacementDraft,
} from "./placement-draft";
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
  const [storageUnavailable, setStorageUnavailable] = useState(false);
  const draftKey = placementDraftKey(userId, path.id);
  useEffect(() => {
    readPlacementDraft(draftKey, path.version);
  }, [draftKey, path.version]);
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
      clearPlacementDraft(draftKey);
      setOpen(false);
      select({});
      void client.invalidateQueries({ queryKey: historyKey });
    },
  });
  const currentQuestions =
    questions.data?.version === path.version ? questions.data : undefined;
  const answered =
    currentQuestions?.questions.filter((question) =>
      question.choices.some(({ id }) => id === selected[question.id]),
    ).length ?? 0;
  function refreshPlacement() {
    clearPlacementDraft(draftKey);
    submit.reset();
    select({});
    void client.invalidateQueries({
      queryKey: ["learning-path-public", path.slug],
    });
  }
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
            select(readPlacementDraft(draftKey, path.version));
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
              ? refreshPlacement
              : undefined
          }
        />
      )}
      {open && questions.data && !currentQuestions && (
        <div role="status">
          <p>Lộ trình đã đổi phiên bản. Hãy tải bộ câu hỏi mới.</p>
          <button
            type="button"
            className="button button-secondary"
            onClick={refreshPlacement}
          >
            Tải lại câu hỏi
          </button>
        </div>
      )}
      {open && currentQuestions && (
        <form
          className={styles.form}
          onSubmit={(event) => {
            event.preventDefault();
            if (answered === currentQuestions.questions.length)
              submit.mutate(currentQuestions);
          }}
        >
          <p>
            {storageUnavailable
              ? "Tab này không lưu được bản nháp. Hãy nộp trước khi tải lại trang."
              : "Đáp án nháp được lưu trong tab này và được xóa khi bạn nộp bài, đăng xuất hoặc lộ trình đổi phiên bản."}
          </p>
          <p role="status">
            Đã trả lời {answered}/{currentQuestions.questions.length} câu
          </p>
          {currentQuestions.questions.map((question, index) => (
            <fieldset key={question.id}>
              <legend>
                Câu {index + 1}/{currentQuestions.questions.length} ·{" "}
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
                    disabled={submit.isPending}
                    onChange={() => {
                      const next = { ...selected, [question.id]: choice.id };
                      select(next);
                      setStorageUnavailable(
                        !savePlacementDraft(
                          draftKey,
                          currentQuestions.version,
                          next,
                        ),
                      );
                    }}
                  />{" "}
                  {choice.label}
                </label>
              ))}
            </fieldset>
          ))}
          <button
            className="button button-primary"
            disabled={
              submit.isPending || answered !== currentQuestions.questions.length
            }
          >
            Nộp bài đầu vào
          </button>
        </form>
      )}
    </section>
  );
}
