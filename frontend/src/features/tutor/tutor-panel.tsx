"use client";

import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  ChevronDown,
  LoaderCircle,
  LogIn,
  MessageCircle,
  Send,
  ShieldCheck,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { ErrorReference } from "@/components/error-reference";
import { authQueryKey, useAuth } from "@/features/auth/use-auth";
import { ApiError, api, getErrorMessage } from "@/lib/api/client";
import type {
  TutorFeedback,
  TutorFeedbackResponse,
  TutorHint,
  TutorHintRequest,
} from "@/lib/api/types";
import styles from "./tutor-panel.module.css";

type TutorPanelProps = {
  courseSlug: string;
  lessonSlug: string;
  exerciseId?: number;
  compact?: boolean;
};

type Turn = {
  interactionId: number | null;
  question: string;
  answer: string;
  hintLevel: number;
  feedback: TutorFeedback | null;
};

function TutorFrame({
  children,
  compact = false,
}: {
  children: ReactNode;
  compact?: boolean;
}) {
  return (
    <details className={styles.panel} open={!compact}>
      <summary className={styles.heading}>
        <span className={styles.headingIcon}>
          <Sparkles size={19} aria-hidden="true" />
        </span>
        <span className={styles.headingText}>
          <strong>Gia sư EduSky</strong>
          <span>Gợi ý theo bài đang học</span>
        </span>
        <ChevronDown className={styles.chevron} size={17} aria-hidden="true" />
      </summary>
      <div className={styles.body}>{children}</div>
    </details>
  );
}

function TutorError({
  error,
  loginHref,
}: {
  error: unknown;
  loginHref: string;
}) {
  let message = getErrorMessage(
    error,
    "Chưa nhận được câu trả lời. Bạn có thể giữ câu hỏi và gửi lại.",
  );
  if (error instanceof ApiError) {
    const messages: Record<string, string> = {
      TUTOR_RATE_LIMITED:
        "Bạn vừa gửi nhiều câu hỏi trong thời gian ngắn. Hãy chờ một lúc rồi gửi lại.",
      TUTOR_QUOTA_EXCEEDED:
        "Hạn mức gia sư hôm nay đã hết. Hạn mức ngày được làm mới vào 00:00 UTC.",
      TUTOR_PROVIDER_UNAVAILABLE:
        "Gia sư chưa trả lời được lúc này. Câu hỏi vẫn được giữ để bạn chủ động gửi lại.",
      TUTOR_UNAVAILABLE:
        "Gia sư đang tạm thời không khả dụng. Bạn vẫn có thể đọc bài và luyện tập, rồi quay lại hỏi sau.",
      EMAIL_VERIFICATION_REQUIRED:
        "Xác minh email của bạn để gửi câu hỏi cho gia sư.",
    };
    message = messages[error.code] ?? message;
  }
  return (
    <div className={styles.error} role="alert">
      <p>{message}</p>
      {error instanceof ApiError && error.status === 401 && (
        <Link className="text-link" href={loginHref}>
          Đăng nhập lại <ArrowRight size={15} />
        </Link>
      )}
      {error instanceof ApiError &&
        error.code === "EMAIL_VERIFICATION_REQUIRED" && (
          <Link className="text-link" href="/verify-email">
            Xác minh email <ArrowRight size={15} />
          </Link>
        )}
      <ErrorReference error={error} />
    </div>
  );
}

function TutorConversation({
  courseSlug,
  lessonSlug,
  exerciseId,
  loginHref,
}: Omit<TutorPanelProps, "compact"> & { loginHref: string }) {
  const queryClient = useQueryClient();
  const [question, setQuestion] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [feedbackPendingId, setFeedbackPendingId] = useState<number | null>(
    null,
  );
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const request = useRef<AbortController | null>(null);
  const questionId = useId();
  const helpId = `${questionId}-help`;
  const characterCount = Array.from(question).length;
  const tooLong = characterCount > 1000;

  useEffect(() => () => request.current?.abort(), []);

  async function askTutor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submittedQuestion = question.trim();
    if (
      request.current ||
      !submittedQuestion ||
      Array.from(submittedQuestion).length > 1000
    )
      return;
    const controller = new AbortController();
    request.current = controller;
    setError(null);
    setPending(true);
    const body: TutorHintRequest = {
      courseSlug,
      lessonSlug,
      question: submittedQuestion,
    };
    if (exerciseId !== undefined) body.exerciseId = exerciseId;
    try {
      const hint = await api.post<TutorHint>("/tutor/hints", body, {
        timeoutMs: 60_000,
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      setTurns((current) => [
        ...current,
        {
          interactionId: hint.interactionId ?? null,
          question: submittedQuestion,
          answer: hint.answer,
          hintLevel: hint.hintLevel,
          feedback: null,
        },
      ]);
      setFeedbackError(null);
      setQuestion("");
    } catch (failure) {
      if (controller.signal.aborted) return;
      setError(failure);
      if (failure instanceof ApiError && failure.status === 401) {
        void queryClient.invalidateQueries({ queryKey: authQueryKey });
      }
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
  }

  async function rateTurn(interactionId: number, feedback: TutorFeedback) {
    if (feedbackPendingId !== null) return;
    setFeedbackPendingId(interactionId);
    setFeedbackError(null);
    try {
      const saved = await api.put<TutorFeedbackResponse>(
        `/tutor/interactions/${interactionId}/feedback`,
        { feedback },
      );
      setTurns((current) =>
        current.map((item) =>
          item.interactionId === saved.interactionId
            ? { ...item, feedback: saved.feedback }
            : item,
        ),
      );
    } catch (failure) {
      setFeedbackError(
        getErrorMessage(failure, "Chưa gửi được đánh giá. Vui lòng thử lại."),
      );
    } finally {
      setFeedbackPendingId(null);
    }
  }

  return (
    <>
      {turns.length ? (
        <>
          <ol
            className={styles.conversation}
            aria-label="Các câu hỏi và gợi ý trong trang này"
          >
            {turns.map((turn, index) => (
              <li className={styles.turn} key={turn.interactionId ?? index}>
                <div className={styles.question}>
                  <span>Câu hỏi của bạn</span>
                  <p>{turn.question}</p>
                </div>
                <div className={styles.answer}>
                  <span className={styles.level}>
                    <Sparkles size={13} aria-hidden="true" />
                    Gợi ý bậc {turn.hintLevel}
                  </span>
                  <p>{turn.answer}</p>
                  {turn.interactionId != null && (
                    <div
                      className={styles.feedbackRow}
                      aria-label="Đánh giá mức độ hữu ích của gợi ý"
                    >
                      <span>Gợi ý này có ích?</span>
                      <div className={styles.feedbackActions}>
                        <button
                          type="button"
                          className={`${styles.feedbackButton} ${
                            turn.feedback === "HELPFUL"
                              ? styles.feedbackSelected
                              : ""
                          }`}
                          aria-pressed={turn.feedback === "HELPFUL"}
                          disabled={feedbackPendingId === turn.interactionId}
                          onClick={() =>
                            void rateTurn(turn.interactionId!, "HELPFUL")
                          }
                        >
                          <ThumbsUp size={13} aria-hidden="true" />
                          Hữu ích
                        </button>
                        <button
                          type="button"
                          className={`${styles.feedbackButton} ${
                            turn.feedback === "NOT_HELPFUL"
                              ? styles.feedbackSelectedNegative
                              : ""
                          }`}
                          aria-pressed={turn.feedback === "NOT_HELPFUL"}
                          disabled={feedbackPendingId === turn.interactionId}
                          onClick={() =>
                            void rateTurn(turn.interactionId!, "NOT_HELPFUL")
                          }
                        >
                          <ThumbsDown size={13} aria-hidden="true" />
                          Chưa hữu ích
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ol>
          {feedbackError && (
            <p className={styles.feedbackError} role="alert">
              {feedbackError}
            </p>
          )}
          <button
            type="button"
            className={styles.clearButton}
            disabled={pending}
            onClick={() => {
              setTurns([]);
              setFeedbackError(null);
            }}
          >
            <Trash2 size={13} aria-hidden="true" />
            Xóa các lượt hỏi trong trang
          </button>
        </>
      ) : (
        <div className={styles.welcome}>
          <MessageCircle size={22} aria-hidden="true" />
          <p>
            {exerciseId !== undefined
              ? "Bạn đang vướng ở đâu? Hãy nêu điều đã thử hoặc phần chưa hiểu để nhận gợi ý."
              : "Có khái niệm nào chưa rõ? Hãy đặt một câu hỏi về bài học này."}
          </p>
        </div>
      )}
      <p className={styles.contextNote}>
        Mỗi câu hỏi được xử lý độc lập. Câu trả lời của AI có thể sai, hãy đối
        chiếu với bài học.
      </p>
      <form className={styles.form} onSubmit={askTutor}>
        <label htmlFor={questionId}>Câu hỏi của bạn</label>
        <textarea
          id={questionId}
          value={question}
          rows={3}
          placeholder="Mình chưa hiểu…"
          disabled={pending}
          aria-describedby={helpId}
          aria-invalid={tooLong || undefined}
          onChange={(event) => setQuestion(event.target.value)}
          onKeyDown={(event) => {
            if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }
          }}
        />
        <div className={styles.inputHelp} id={helpId}>
          <span>
            {tooLong
              ? "Rút ngắn câu hỏi còn tối đa 1.000 ký tự."
              : "Chỉ gửi câu hỏi học tập, tránh thông tin cá nhân."}
          </span>
          <span className={tooLong ? styles.overLimit : ""}>
            {characterCount}/1.000
          </span>
        </div>
        {error != null && <TutorError error={error} loginHref={loginHref} />}
        <button
          className={`button ${styles.sendButton}`}
          type="submit"
          disabled={pending || !question.trim() || tooLong}
        >
          {pending ? (
            <LoaderCircle
              size={16}
              className={styles.spinner}
              aria-hidden="true"
            />
          ) : (
            <Send size={16} aria-hidden="true" />
          )}
          {pending
            ? "Gia sư đang chuẩn bị gợi ý…"
            : error
              ? "Gửi lại câu hỏi"
              : "Gửi câu hỏi"}
        </button>
      </form>
      <span className="sr-only" role="status">
        {pending
          ? "Đang chờ câu trả lời từ gia sư."
          : turns.length
            ? "Đã nhận gợi ý mới từ gia sư."
            : ""}
      </span>
    </>
  );
}

export function TutorPanel({
  courseSlug,
  lessonSlug,
  exerciseId,
  compact,
}: TutorPanelProps) {
  const auth = useAuth();
  const pathname = usePathname();
  const contextSearch =
    exerciseId === undefined
      ? ""
      : `?${new URLSearchParams({ course: courseSlug, lesson: lessonSlug })}`;
  const loginHref = `/login?returnTo=${encodeURIComponent(pathname + contextSearch)}`;
  return (
    <TutorFrame compact={compact}>
      {auth.isPending ? (
        <div className={styles.pending} role="status">
          <LoaderCircle
            className={styles.spinner}
            size={17}
            aria-hidden="true"
          />
          Đang chuẩn bị gia sư…
        </div>
      ) : auth.user ? (
        <TutorConversation
          key={`${auth.user.id}:${courseSlug}:${lessonSlug}:${exerciseId ?? "lesson"}`}
          courseSlug={courseSlug}
          lessonSlug={lessonSlug}
          exerciseId={exerciseId}
          loginHref={loginHref}
        />
      ) : (
        <div className={styles.guest}>
          <ShieldCheck size={25} aria-hidden="true" />
          <h3>Cùng tháo gỡ từng câu hỏi</h3>
          <p>Đăng nhập để nhận gợi ý theo bài học và các lần nộp của bạn.</p>
          {auth.error && (
            <>
              <p className={styles.guestError}>{getErrorMessage(auth.error)}</p>
              <button
                className="button button-secondary"
                onClick={() => void auth.refetch()}
              >
                Kiểm tra lại phiên
              </button>
            </>
          )}
          <Link className={`button ${styles.sendButton}`} href={loginHref}>
            <LogIn size={16} aria-hidden="true" />
            Đăng nhập để hỏi
          </Link>
        </div>
      )}
    </TutorFrame>
  );
}
