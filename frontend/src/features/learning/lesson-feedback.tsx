"use client";

import { useMutation } from "@tanstack/react-query";
import { useRef } from "react";
import { ApiError, api } from "@/lib/api/client";
import { lessonPath } from "@/lib/catalog";
import styles from "./lesson-feedback.module.css";

export function LessonFeedback({
  courseSlug,
  lessonSlug,
}: {
  courseSlug: string;
  lessonSlug: string;
}) {
  const responseId = useRef<string>(null);
  const send = useMutation({
    mutationFn: (helpful: boolean) => {
      responseId.current ??= crypto.randomUUID();
      return api.post<void>(`${lessonPath(courseSlug, lessonSlug)}/feedback`, {
        responseId: responseId.current,
        helpful,
      });
    },
  });
  return (
    <section
      className={`panel ${styles.feedback}`}
      aria-labelledby="lesson-feedback-title"
    >
      <h2 id="lesson-feedback-title">Bài này có giúp bạn không?</h2>
      {send.isSuccess ? (
        <p role="status">Cảm ơn bạn đã phản hồi.</p>
      ) : send.isError ? (
        <>
          <p role="alert">
            {send.error instanceof ApiError && send.error.status === 429
              ? "Đã đến giới hạn phản hồi. Hãy thử lại sau một phút."
              : "Chưa gửi được phản hồi. Bạn có thể thử lại."}
          </p>
          <button
            type="button"
            className="button button-secondary"
            onClick={() => send.mutate(send.variables!)}
          >
            Gửi lại phản hồi
          </button>
        </>
      ) : (
        <div className={styles.actions}>
          <button
            type="button"
            className="button button-secondary"
            disabled={send.isPending}
            onClick={() => send.mutate(true)}
          >
            Có, hữu ích
          </button>
          <button
            type="button"
            className="button button-secondary"
            disabled={send.isPending}
            onClick={() => send.mutate(false)}
          >
            Chưa hữu ích
          </button>
          {send.isPending && <p role="status">Đang gửi…</p>}
        </div>
      )}
    </section>
  );
}
