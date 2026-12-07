"use client";

import { FileUp } from "lucide-react";
import { useRef, useState, type ChangeEvent } from "react";
import { readLessonMarkdown, type LessonText } from "./lesson-markdown";

export function MarkdownFilePicker({
  onImport,
}: {
  onImport: (lesson: LessonText) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function selectFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      onImport(await readLessonMarkdown(file));
    } catch (error) {
      setError(error instanceof Error ? error.message : "Chưa nhập được tệp.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="markdown-file-picker">
      <input
        ref={input}
        type="file"
        accept=".md,.markdown,.txt"
        aria-label="Tệp Markdown"
        onChange={selectFile}
        hidden
      />
      <button
        type="button"
        className="button button-secondary"
        disabled={busy}
        onClick={() => input.current?.click()}
      >
        <FileUp size={16} aria-hidden="true" />{" "}
        {busy ? "Đang đọc tệp…" : "Nhập Markdown"}
      </button>
      {error && (
        <p className="error-message" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
