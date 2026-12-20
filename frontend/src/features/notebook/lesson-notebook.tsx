"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bookmark,
  BookmarkCheck,
  ChevronDown,
  LockKeyhole,
  NotebookPen,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { ApiError, api, getErrorMessage } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import { lessonPath } from "@/lib/catalog";
import styles from "./notebook.module.css";

type Entry = components["schemas"]["NotebookEntry"];
type Input = components["schemas"]["NotebookUpdate"];
type Action = "bookmark" | "save" | "delete";
const limit = 4000;

function useUnsavedWarning(unsaved: boolean) {
  useEffect(() => {
    if (!unsaved) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    function checkLink(event: MouseEvent) {
      const link =
        event.target instanceof Element &&
        event.target.closest<HTMLAnchorElement>("a[href]");
      if (
        !link ||
        link.target === "_blank" ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey ||
        event.button !== 0 ||
        link.pathname === location.pathname
      )
        return;
      if (
        !window.confirm("Ghi chú chưa lưu. Bạn muốn rời trang và bỏ thay đổi?")
      ) {
        event.preventDefault();
        event.stopPropagation();
      }
    }
    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", checkLink, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("click", checkLink, true);
    };
  }, [unsaved]);
}

export function LessonNotebook({
  userId,
  courseSlug,
  lessonSlug,
}: {
  userId: number;
  courseSlug: string;
  lessonSlug: string;
}) {
  const client = useQueryClient();
  const endpoint = `/me/learning${lessonPath(courseSlug, lessonSlug)}/notebook`;
  const key = ["notebook", userId, endpoint];
  const entry = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => api.get<Entry>(endpoint, { signal }),
    // Keep the original revision while editing. The server rejects stale writes.
    staleTime: Infinity,
    gcTime: 0,
  });
  const [expanded, setExpanded] = useState(
    () => typeof window !== "undefined" && window.location.hash === "#ghi-chu",
  );
  const [draft, setDraft] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const write = useMutation({
    mutationFn: ({ body }: { body: Input; action: Action }) =>
      api.put<Entry>(endpoint, body),
    onSuccess: (result, { action }) => {
      client.setQueryData(key, result);
      void client.invalidateQueries({ queryKey: ["saved-lessons", userId] });
      if (action !== "bookmark") setDraft(null);
      setMessage(
        action === "delete"
          ? "Đã xóa ghi chú."
          : action === "save"
            ? "Đã lưu ghi chú."
            : result.bookmarked
              ? "Đã thêm vào sổ tay."
              : "Đã bỏ đánh dấu.",
      );
    },
  });
  const saved = entry.data;
  const value = draft ?? saved?.note ?? "";
  const dirty = draft !== null && draft !== saved?.note;
  const length = Array.from(value).length;
  const conflict =
    write.error instanceof ApiError && write.error.status === 409;
  const busy = write.isPending || entry.isFetching;
  useUnsavedWarning(dirty || write.isPending);
  if (entry.isError)
    return (
      <div className={styles.error} role="alert">
        Chưa tải được sổ tay.{" "}
        <button type="button" onClick={() => void entry.refetch()}>
          Thử lại
        </button>
      </div>
    );
  if (!saved)
    return (
      <p role="status" className={styles.loading}>
        Đang mở sổ tay…
      </p>
    );
  const canSave =
    dirty && length <= limit && Boolean(value.trim()) && !busy && !conflict;
  function change(action: Action, current: Entry) {
    if (busy || conflict || (action === "save" && !canSave)) return;
    if (
      action === "delete" &&
      !window.confirm(
        "Xóa ghi chú của bài này, kể cả phần vừa sửa? Dấu trang sẽ được giữ nguyên.",
      )
    )
      return;
    setMessage("");
    write.mutate({
      action,
      body: {
        expectedAccountId: userId,
        revision: current.revision,
        bookmarked:
          action === "bookmark" ? !current.bookmarked : current.bookmarked,
        note:
          action === "bookmark"
            ? current.note
            : action === "delete"
              ? ""
              : value,
      },
    });
  }

  return (
    <section className={styles.tools} aria-label="Sổ tay bài học" id="ghi-chu">
      <div className={styles.bar}>
        <button
          type="button"
          disabled={busy || conflict}
          aria-pressed={saved.bookmarked}
          onClick={() => change("bookmark", saved)}
        >
          {saved.bookmarked ? (
            <BookmarkCheck size={17} aria-hidden />
          ) : (
            <Bookmark size={17} aria-hidden />
          )}
          {saved.bookmarked ? "Đã đánh dấu" : "Đánh dấu bài"}
        </button>
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls="lesson-note"
          onClick={() => setExpanded(!expanded)}
        >
          <NotebookPen size={17} aria-hidden />
          {saved.note ? "Ghi chú của tôi" : "Viết ghi chú"}
          <ChevronDown size={15} aria-hidden />
        </button>
        <span role="status" className={styles.status}>
          {write.isPending ? "Đang lưu…" : dirty ? "Chưa lưu ghi chú" : message}
        </span>
      </div>
      <div className={styles.editor} id="lesson-note" hidden={!expanded}>
        <div className={styles.labels}>
          <label htmlFor="personal-note">Ghi chú cá nhân</label>
          <span>
            <LockKeyhole size={13} aria-hidden /> Chỉ mình bạn xem được
          </span>
        </div>
        <textarea
          id="personal-note"
          value={value}
          rows={5}
          readOnly={busy}
          placeholder="Ghi lại điều cần nhớ, ví dụ hoặc câu hỏi để ôn lại…"
          aria-describedby="note-count"
          aria-invalid={length > limit}
          onChange={(event) => {
            setDraft(event.target.value);
            setMessage("");
          }}
          onKeyDown={(event) => {
            if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
              event.preventDefault();
              change("save", saved);
            }
          }}
        />
        <div className={styles.actions}>
          <span
            id="note-count"
            className={length > limit ? styles.error : undefined}
          >
            {length}/{limit}{" "}
            {length > limit ? "· Vượt giới hạn" : "· Ctrl + Enter để lưu"}
          </span>
          {saved.note && (
            <button
              type="button"
              className={styles.remove}
              disabled={busy || conflict}
              onClick={() => change("delete", saved)}
            >
              <Trash2 size={15} aria-hidden /> Xóa ghi chú
            </button>
          )}
          {dirty && (
            <button
              type="button"
              className={styles.cancel}
              disabled={busy}
              onClick={() => {
                setDraft(null);
                setMessage("");
                if (!conflict) write.reset();
              }}
            >
              Hủy sửa
            </button>
          )}
          <button
            type="button"
            className="button button-primary"
            disabled={!canSave}
            onClick={() => change("save", saved)}
          >
            Lưu ghi chú
          </button>
        </div>
      </div>
      {write.isError && (
        <div role="alert" className={styles.error}>
          {getErrorMessage(write.error, "Chưa lưu được. Hãy thử lại.")}
          {conflict && (
            <button
              type="button"
              onClick={() => {
                if (
                  write.error instanceof ApiError &&
                  write.error.code === "NOTEBOOK_ACCOUNT_CHANGED"
                ) {
                  window.location.reload();
                } else if (
                  !dirty ||
                  window.confirm("Bỏ phần chưa lưu và tải bản mới nhất?")
                ) {
                  setDraft(null);
                  write.reset();
                  void entry.refetch();
                }
              }}
            >
              Tải bản mới
            </button>
          )}
        </div>
      )}
    </section>
  );
}
