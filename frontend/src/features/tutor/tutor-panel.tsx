"use client";

import { catalogQueries, lessonPath } from "@/lib/catalog";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  ChevronDown,
  LoaderCircle,
  LogIn,
  Paperclip,
  Bot,
  X,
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
import { useAvailability } from "@/features/learning/use-availability";
import { snippetForTutor } from "./snippet";
import styles from "./tutor-panel.module.css";

type TutorPanelProps = {
  courseSlug: string;
  lessonSlug: string;
  exerciseId?: number;
  code?: string;
  trialNote?: string;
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
    <details
      id={compact ? "exercise-tutor" : undefined}
      className={styles.panel}
      open={!compact}
    >
      <summary className={styles.heading}>
        <span className={styles.headingIcon}>
          <Bot size={23} aria-hidden="true" />
        </span>
        <span className={styles.headingText}>
          <strong>Gia sư EduSky</strong>
          <span>AI Tutor · Gợi ý theo bài học</span>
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
  code,
  trialNote,
  loginHref,
}: Omit<TutorPanelProps, "compact"> & { loginHref: string }) {
  const auth = useAuth();
  const availability = useAvailability(auth.user?.id);
  const offline = availability.data?.tutorConfigured === false;
  const [stream, setStream] = useState("");
  const lesson = useQuery(catalogQueries.lesson(courseSlug, lessonSlug));
  const [snippet, setSnippet] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);
  const history = useRef<HTMLOListElement>(null);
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
  const message = question + (snippet ? "\n\nMã đang thử:\n" + snippet : "");
  const characterCount = Array.from(message).length;
  useEffect(() => {
    if (history.current)
      history.current.scrollTop = history.current.scrollHeight;
  }, [turns.length]);
  const tooLong = characterCount > 1000;

  useEffect(() => () => request.current?.abort(), []);

  async function askTutor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submittedQuestion = message.trim();
    if (
      offline ||
      availability.isPending ||
      !question.trim() ||
      request.current ||
      !submittedQuestion ||
      Array.from(submittedQuestion).length > 1000
    )
      return;
    const controller = new AbortController();
    request.current = controller;
    setError(null);
    setStream("");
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
        onDelta: (chunk) => {
          if (!controller.signal.aborted) setStream((text) => text + chunk);
        },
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
      setSnippet("");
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
            ref={history}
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
          <p>
            {exerciseId
              ? "Bạn muốn bắt đầu từ đâu?"
              : "Bạn cần làm rõ phần nào trong bài?"}
          </p>
        </div>
      )}
      {pending && stream && (
        <div className={styles.answer}>
          <p>{stream}</p>
        </div>
      )}
      {turns.length > 0 && lesson.data && (
        <div className={styles.prompts}>
          {lesson.data.previousLessonSlug && (
            <Link
              className="text-link"
              href={lessonPath(courseSlug, lesson.data.previousLessonSlug)}
            >
              ← Bài trước
            </Link>
          )}
          <Link className="text-link" href={lessonPath(courseSlug, lessonSlug)}>
            Xem lại bài học
          </Link>
          {lesson.data.nextLessonSlug && (
            <Link
              className="text-link"
              href={lessonPath(courseSlug, lesson.data.nextLessonSlug)}
            >
              Bài sau →
            </Link>
          )}
        </div>
      )}
      {offline && (
        <div className={styles.offline} role="status">
          Gia sư đang tạm nghỉ. Bạn có thể soạn câu hỏi ở đây và gửi khi dịch vụ
          mở lại.{" "}
          <button
            type="button"
            onClick={() => void availability.refetch()}
            disabled={availability.isFetching}
          >
            Kiểm tra lại
          </button>
        </div>
      )}
      {!question.trim() && !pending && (
        <div className={styles.prompts}>
          {(exerciseId
            ? [
                [
                  "Gợi ý bước đầu",
                  "Mình nên chia bài toán thành những bước nào?",
                ],
                [
                  "Tìm nguyên nhân lỗi",
                  "Mình nên kiểm tra điều kiện và dữ liệu đầu vào nào trước?",
                ],
                [
                  "Thử trường hợp biên",
                  "Gợi ý một trường hợp biên để mình tự kiểm tra.",
                ],
              ]
            : [
                [
                  "Giải thích khái niệm",
                  "Giải thích ý chính của bài này bằng ngôn ngữ đơn giản.",
                ],
                [
                  "Cho ví dụ",
                  "Cho mình một ví dụ khác để hiểu ý chính của bài.",
                ],
                [
                  "Tự kiểm tra",
                  "Đặt một câu hỏi ngắn để mình tự kiểm tra kiến thức vừa học.",
                ],
              ]
          ).map(([label, prompt]) => (
            <button
              type="button"
              key={label}
              onClick={() => {
                setQuestion(prompt);
                input.current?.focus();
              }}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <form className={styles.form} onSubmit={askTutor}>
        <label htmlFor={questionId}>Câu hỏi của bạn</label>
        <textarea
          ref={input}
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
        {trialNote && !snippet && (
          <button
            type="button"
            className="text-link"
            disabled={pending}
            onClick={() =>
              setSnippet(snippetForTutor(trialNote + "\n" + (code ?? "")))
            }
          >
            Đính kèm lỗi chạy thử và mã
          </button>
        )}
        {exerciseId && code?.trim() && !snippet && (
          <button
            type="button"
            className={styles.attach}
            disabled={pending}
            onClick={() => setSnippet(snippetForTutor(code))}
          >
            <Paperclip size={14} /> Đính kèm mã đang viết
          </button>
        )}
        {snippet && (
          <div className={styles.snippet}>
            <button
              type="button"
              className={styles.attach}
              disabled={pending}
              onClick={() => setSnippet("")}
            >
              <X size={15} /> Bỏ mã đính kèm
            </button>
            <p>
              Bản chụp tối đa 600 ký tự. Kiểm tra và xóa mọi thông tin riêng tư
              trước khi gửi.
            </p>
            <textarea
              aria-label="Xem và sửa mã đính kèm"
              rows={4}
              value={snippet}
              disabled={pending}
              onChange={(e) => setSnippet(snippetForTutor(e.target.value))}
            />
          </div>
        )}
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
          disabled={
            pending ||
            availability.isPending ||
            offline ||
            !question.trim() ||
            tooLong
          }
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
      <p className={styles.contextNote}>
        Ctrl + Enter để gửi. Câu hỏi, nội dung đính kèm, trích bài, trình độ đầu
        vào (nếu có) và kết quả chấm gần nhất (nếu có) được gửi tới nhà cung cấp
        AI. Mỗi câu hỏi được xử lý độc lập. Hãy đối chiếu gợi ý AI với bài học.
      </p>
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
  code,
  trialNote,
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
          code={code}
          trialNote={trialNote}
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
