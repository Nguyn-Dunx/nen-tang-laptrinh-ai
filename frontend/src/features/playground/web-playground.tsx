"use client";

import { Code2, Play, RotateCcw } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useAuth } from "@/features/auth/use-auth";
import { useDraftCode } from "@/features/sandbox/use-draft-code";
import {
  isWebSourceChanged,
  previewDocument,
  WEB_SOURCE_LIMIT,
  webExample,
  webLanguages,
  type WebLanguage,
  type WebSource,
} from "./preview-document";
import styles from "./web-playground.module.css";

const labels: Record<WebLanguage, string> = {
  html: "HTML",
  css: "CSS",
  javascript: "JavaScript",
};

export function WebPlayground({
  initial = webExample,
  language = "html",
  block = 0,
}: {
  block?: number;
  initial?: WebSource;
  language?: WebLanguage;
}) {
  const textId = useId();
  const resetHintId = useId();
  const confirmMessageId = useId();
  const resetButtonRef = useRef<HTMLButtonElement>(null);
  const cancelButtonRef = useRef<HTMLButtonElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [original] = useState(initial);
  const auth = useAuth();
  const pathname = usePathname();
  const [raw, save, draftStatus] = useDraftCode(
    "web:" + pathname + ":" + block + ":" + language,
    auth.user?.id,
    JSON.stringify(original),
  );
  const source = restoreSource(raw, original);
  const setSource = (next: WebSource) => save(JSON.stringify(next));
  const [selected, setSelected] = useState(language);
  const [confirmReset, setConfirmReset] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [result, setResult] = useState<{ run: number; doc: string } | null>(
    null,
  );
  const tooLong = webLanguages.some(
    (item) => source[item].length > WEB_SOURCE_LIMIT,
  );
  const hasSource = webLanguages.some((item) => Boolean(source[item].trim()));
  const hasChanges = isWebSourceChanged(source, original);

  useEffect(() => {
    if (confirmReset) {
      cancelButtonRef.current?.focus();
    }
  }, [confirmReset]);

  function run() {
    if (tooLong || !hasSource) return;
    setStatusMessage("");
    setResult((previous) => ({
      run: (previous?.run ?? 0) + 1,
      doc: previewDocument(source),
    }));
  }

  function handleChange(value: string) {
    const next = { ...source, [selected]: value };
    setSource(next);
    setStatusMessage("");
    if (confirmReset && !isWebSourceChanged(next, original)) {
      setConfirmReset(false);
    }
  }

  function openResetConfirm() {
    if (!hasChanges) return;
    setStatusMessage("");
    setConfirmReset(true);
  }

  function cancelReset() {
    setConfirmReset(false);
    resetButtonRef.current?.focus();
  }

  function confirmRestore() {
    setSource(original);
    setResult(null);
    setConfirmReset(false);
    setStatusMessage("Đã khôi phục mã ví dụ.");
    // The reset button becomes disabled once source matches original, so move focus to the textarea.
    textareaRef.current?.focus();
  }

  return (
    <section className={styles.lab} aria-label="Môi trường thử mã Web">
      <div className={styles.sources}>
        <div className={styles.toolbar}>
          <div
            className={styles.languages}
            role="group"
            aria-label="Ngôn ngữ soạn thảo"
          >
            {webLanguages.map((item) => (
              <button
                type="button"
                key={item}
                aria-pressed={selected === item}
                onClick={() => setSelected(item)}
              >
                {labels[item]}
              </button>
            ))}
          </div>
          <div className={styles.actions}>
            <span id={resetHintId} className="sr-only">
              Khôi phục HTML, CSS và JavaScript về ví dụ ban đầu.
            </span>
            <button
              ref={resetButtonRef}
              type="button"
              className={`button ${styles.resetButton}`}
              aria-describedby={resetHintId}
              aria-expanded={confirmReset}
              disabled={!hasChanges}
              onClick={openResetConfirm}
            >
              <RotateCcw size={16} aria-hidden="true" /> Đặt lại ví dụ
            </button>
            <button
              type="button"
              className="button button-primary"
              disabled={tooLong || !hasSource}
              onClick={run}
            >
              <Play size={16} aria-hidden="true" /> Chạy thử
            </button>
          </div>
        </div>
        {confirmReset && (
          <div
            className={styles.confirm}
            role="group"
            aria-labelledby={confirmMessageId}
            onKeyDown={(event) => {
              if (event.key === "Escape") {
                event.preventDefault();
                event.stopPropagation();
                cancelReset();
              }
            }}
          >
            <p id={confirmMessageId}>
              Khôi phục mã ví dụ ban đầu? Mã bạn đang sửa ở cả HTML, CSS và
              JavaScript sẽ bị thay thế.
            </p>
            <div className={styles.confirmActions}>
              <button
                type="button"
                className="button button-primary"
                onClick={confirmRestore}
              >
                Khôi phục
              </button>
              <button
                ref={cancelButtonRef}
                type="button"
                className={`button ${styles.cancelButton}`}
                onClick={cancelReset}
              >
                Hủy
              </button>
            </div>
          </div>
        )}
        <div role="status" aria-live="polite" className={styles.status}>
          {statusMessage}
        </div>
        <label className="sr-only" htmlFor={textId}>
          Mã {labels[selected]}
        </label>
        <textarea
          disabled={auth.isPending}
          ref={textareaRef}
          id={textId}
          className={styles.source}
          rows={14}
          value={source[selected]}
          onChange={(event) => handleChange(event.target.value)}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
        />
        <div className={styles.footer}>
          {tooLong ? (
            <span role="alert">Mỗi vùng mã có tối đa 20.000 ký tự.</span>
          ) : (
            <span>{draftStatus}</span>
          )}
          <span>{source[selected].length.toLocaleString("vi-VN")}/20.000</span>
        </div>
      </div>
      <div className={styles.results}>
        <h2>Kết quả chạy thử</h2>
        {result ? (
          <iframe
            key={result.run}
            title="Kết quả chạy thử Web"
            sandbox="allow-scripts"
            referrerPolicy="no-referrer"
            srcDoc={result.doc}
          />
        ) : (
          <div className={styles.empty}>
            <Code2 size={27} aria-hidden="true" />
            <p>Bấm Chạy thử để xem trang Web.</p>
          </div>
        )}
      </div>
    </section>
  );
}

function restoreSource(raw: string, original: WebSource): WebSource {
  try {
    const parsed = JSON.parse(raw);
    if (webLanguages.every((key) => typeof parsed?.[key] === "string"))
      return parsed;
  } catch {
    /* A damaged draft must not block the editor. */
  }
  return original;
}

export function WebCodeExample({
  code,
  language,
  block,
}: {
  block: number;
  code: string;
  language: WebLanguage;
}) {
  const [open, setOpen] = useState(false);
  return (
    <details
      className={styles.example}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>Thử đoạn {labels[language]}</summary>
      {open && (
        <WebPlayground
          block={block}
          language={language}
          initial={{
            html: webExample.html,
            css: "",
            javascript: "",
            [language]: code,
          }}
        />
      )}
    </details>
  );
}
