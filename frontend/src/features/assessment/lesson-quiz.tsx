"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CircleCheck, CircleX, ListChecks, RotateCcw } from "lucide-react";
import { useState, useEffect } from "react";
import { api, ApiError, getErrorMessage } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import { lessonPath } from "@/lib/catalog";
import styles from "./assessment.module.css";

type Quiz = components["schemas"]["LessonQuiz"];
export function LessonQuiz({
  userId,
  courseSlug,
  lessonSlug,
}: {
  userId: number;
  courseSlug: string;
  lessonSlug: string;
}) {
  const endpoint = `/me/learning${lessonPath(courseSlug, lessonSlug)}/quiz`;
  const key = ["lesson-quiz", userId, endpoint];
  const client = useQueryClient();
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => api.get<Quiz>(endpoint, { signal }),
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const [choices, setChoices] = useState<Record<number, number>>({});
  const [retry, setRetry] = useState(false);
  const [onlyMissed, setOnlyMissed] = useState(false);
  const submit = useMutation({
    mutationFn: (body: components["schemas"]["QuizAttempt"]) =>
      api.post<Quiz>(endpoint, body),
    onSuccess: (next) => {
      client.setQueryData(key, next);
      void client.invalidateQueries({
        queryKey: ["learning", userId, "study"],
      });
      setRetry(false);
      setOnlyMissed(false);
      setChoices({});
    },
  });
  const quiz = query.data;
  useEffect(() => {
    if (quiz?.quizId && location.hash === "#quiz")
      document.getElementById("quiz")?.scrollIntoView();
  }, [quiz?.quizId]);
  if (query.isError)
    return (
      <p role="alert">
        Không tải được quiz.{" "}
        <button className="text-link" onClick={() => void query.refetch()}>
          Thử lại
        </button>
      </p>
    );
  if (!quiz?.quizId) return null;
  const result = retry ? null : quiz.result;
  const answered = Object.keys(choices).length;
  return (
    <section className={styles.quiz} id="quiz" aria-label="Quiz cuối bài">
      <div className={styles.row}>
        <h2>
          <ListChecks size={22} aria-hidden /> Quiz cuối bài
        </h2>
        <strong className={styles.badge}>
          {result
            ? `Đúng ${result.correctCount}/${quiz.questions.length}`
            : `Đã chọn ${answered}/${quiz.questions.length}`}
        </strong>
      </div>
      {result ? (
        <p role="status">
          Cao nhất {result.bestCount}/{quiz.questions.length} · Đã làm{" "}
          {result.attempts} lượt
        </p>
      ) : onlyMissed ? (
        <p role="status">
          Chỉ làm lại câu sai. Các đáp án đúng được giữ nguyên khi chấm cả bài.
        </p>
      ) : (
        <p>
          Chọn một đáp án cho mỗi câu. Bạn có thể làm lại sau khi xem giải
          thích.
        </p>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (
            !quiz.quizId ||
            submit.isPending ||
            result ||
            answered !== quiz.questions.length
          )
            return;
          submit.mutate({
            quizId: quiz.quizId,
            answers: quiz.questions.map((_, i) => choices[i]),
          });
        }}
      >
        {quiz.questions.map((q, i) => {
          const previous = quiz.result?.feedback[i];
          if (
            onlyMissed &&
            previous &&
            previous.selectedIndex === previous.correctIndex
          )
            return null;
          const mark = result?.feedback[i];
          const selected = mark?.selectedIndex ?? choices[i];
          return (
            <fieldset
              key={i}
              className={styles.question}
              disabled={submit.isPending || !!mark}
            >
              <legend>
                {i + 1}. {q.prompt}
              </legend>
              {q.choices.map((choice, j) => {
                const correct = mark?.correctIndex === j;
                const wrong = !!mark && j === selected && !correct;
                return (
                  <label
                    className={styles.choice}
                    key={j}
                    data-outcome={
                      correct ? "correct" : wrong ? "wrong" : undefined
                    }
                  >
                    <input
                      type="radio"
                      name={`quiz-${i}`}
                      value={j}
                      checked={selected === j}
                      onChange={() => setChoices({ ...choices, [i]: j })}
                    />
                    <span>{choice}</span>
                    {correct && (
                      <>
                        <CircleCheck size={16} aria-hidden /> Đúng
                      </>
                    )}
                    {wrong && (
                      <>
                        <CircleX size={16} aria-hidden /> Bạn chọn
                      </>
                    )}
                  </label>
                );
              })}
              {mark && (
                <p className={styles.explain}>
                  <strong>Giải thích · </strong>
                  {mark.explanation}
                </p>
              )}
            </fieldset>
          );
        })}
        {submit.isError && (
          <div role="alert" className="error-message">
            {getErrorMessage(submit.error)}
            {submit.error instanceof ApiError &&
              submit.error.status === 409 && (
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={() => {
                    submit.reset();
                    setChoices({});
                    setRetry(false);
                    setOnlyMissed(false);
                    void query.refetch();
                  }}
                >
                  Tải quiz mới
                </button>
              )}
          </div>
        )}
        {result && result.correctCount < quiz.questions.length && (
          <button
            type="button"
            className="button button-primary"
            style={{ marginRight: 10, marginBlock: 6 }}
            onClick={() => {
              const preserved: Record<number, number> = {};
              result.feedback.forEach((mark, i) => {
                if (mark.selectedIndex === mark.correctIndex)
                  preserved[i] = mark.selectedIndex;
              });
              setChoices(preserved);
              setRetry(true);
              setOnlyMissed(true);
              document.getElementById("quiz")?.scrollIntoView();
            }}
          >
            Ôn câu sai
          </button>
        )}
        {result ? (
          <button
            type="button"
            className="button button-secondary"
            onClick={() => setRetry(true)}
          >
            <RotateCcw size={16} /> Làm lại quiz
          </button>
        ) : (
          <button
            type="submit"
            className="button button-primary"
            disabled={
              answered !== quiz.questions.length ||
              submit.isPending ||
              query.isFetching
            }
          >
            {submit.isPending ? "Đang chấm…" : "Chấm quiz"}
          </button>
        )}
      </form>
    </section>
  );
}
