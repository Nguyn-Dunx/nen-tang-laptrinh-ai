"use client";

import {
  Monitor,
  Smartphone,
  Play,
  RotateCcw,
  GripVertical,
  Terminal,
  Minus,
  Plus,
} from "lucide-react";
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

const samples = [
  { id: "hello", name: "Lời chào tương tác", source: webExample },
  {
    id: "counter",
    name: "Bộ đếm lượt nhấn",
    source: {
      html: "<main>\n  <h2>Số lượt nhấn</h2>\n  <output>0</output>\n  <button>Tăng một lượt</button>\n</main>",
      css: "main { text-align:center; padding: 32px; }\noutput { display:block; font-size:5rem; color:#1850d6; }\nbutton { padding:12px; background:#1850d6; color:white; border:0; border-radius:8px; }",
      javascript:
        'let count = 0;\ndocument.querySelector("button").onclick = () => {\n  count += 1;\n  document.querySelector("output").textContent = count;\n  console.log("Lượt nhấn", count);\n};',
    },
  },
  {
    id: "grid",
    name: "Bố cục CSS Grid",
    source: {
      html: "<main>\n  <header>Đầu trang</header>\n  <aside>Menu</aside>\n  <section>Nội dung</section>\n</main>",
      css: "main { display:grid; gap:12px; grid-template-columns:1fr 2fr; }\nmain > * { padding:22px; border-radius:10px; }\nheader { grid-column:span 2; background:#bedbff; }\naside { background:#ffe7b6; }\nsection { min-height:160px; background:#adf5d0; }\n@media (max-width:420px) { aside, section {grid-column:span 2;} }",
      javascript: 'console.log("Chiều rộng", window.innerWidth);',
    },
  },
];
export function PlaygroundStudio() {
  const [sample, setSample] = useState(samples[0]);
  return (
    <>
      <div className={styles.samples}>
        <label>
          Mã mẫu{" "}
          <select
            value={sample.id}
            onChange={(e) =>
              setSample(
                samples.find((s) => s.id === e.target.value) ?? samples[0],
              )
            }
          >
            {samples.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <span>Mỗi mẫu có bản nháp riêng.</span>
      </div>
      <WebPlayground
        initial={sample.source}
        key={sample.id}
        studio={sample.id}
      />
    </>
  );
}
export function WebPlayground({
  studio,
  initial = webExample,
  language = "html",
  block = 0,
}: {
  block?: number;
  studio?: string;
  initial?: WebSource;
  language?: WebLanguage;
}) {
  const [split, setSplit] = useState(52);
  const [narrow, setNarrow] = useState(false);
  const [size, setSize] = useState(15);
  const gutter = useRef<HTMLPreElement>(null);
  function resize(n: number) {
    setSplit(Math.max(34, Math.min(66, Math.round(n))));
  }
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
    "web:" +
      pathname +
      ":" +
      block +
      ":" +
      language +
      (studio && studio !== "hello" ? ":" + studio : ""),
    auth.user?.id,
    JSON.stringify(original),
  );
  const source = restoreSource(raw, original);
  const setSource = (next: WebSource) => save(JSON.stringify(next));
  const [selected, setSelected] = useState(language);
  const [confirmReset, setConfirmReset] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [result, setResult] = useState<{
    run: number;
    doc: string;
    source: string;
  } | null>(null);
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
      source: JSON.stringify(source),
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
    <section
      className={styles.lab}
      data-studio={!!studio}
      style={{ "--split": split + "%" } as React.CSSProperties}
      aria-label="Môi trường thử mã Web"
    >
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
                onClick={() => {
                  if (gutter.current && selected !== item)
                    gutter.current.scrollTop = 0;
                  setSelected(item);
                }}
              >
                <b aria-hidden="true" data-file={item} />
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
        <div className={styles.editor} style={{ fontSize: size }}>
          <pre aria-hidden="true" ref={gutter}>
            {source[selected]
              .split("\n")
              .slice(0, 20001)
              .map((_, i) => i + 1)
              .join("\n")}
          </pre>
          <textarea
            wrap="off"
            key={selected}
            onScroll={(e) => {
              if (gutter.current)
                gutter.current.scrollTop = e.currentTarget.scrollTop;
            }}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                e.preventDefault();
                run();
              }
            }}
            disabled={auth.isPending}
            ref={textareaRef}
            id={textId}
            className={styles.source}
            rows={studio ? 8 : 12}
            value={source[selected]}
            onChange={(event) => handleChange(event.target.value)}
            spellCheck={false}
            autoCapitalize="off"
            autoComplete="off"
          />
        </div>
        <div className={styles.footer}>
          <div className={styles.font}>
            <button
              aria-label="Giảm cỡ chữ"
              disabled={size <= 13}
              onClick={() => setSize(size - 1)}
            >
              <Minus size={14} />
            </button>
            {size}px
            <button
              aria-label="Tăng cỡ chữ"
              disabled={size >= 21}
              onClick={() => setSize(size + 1)}
            >
              <Plus size={14} />
            </button>
          </div>
          {tooLong ? (
            <span role="alert">Mỗi vùng mã có tối đa 20.000 ký tự.</span>
          ) : (
            <span>{draftStatus}</span>
          )}
          <span>{source[selected].length.toLocaleString("vi-VN")}/20.000</span>
        </div>
      </div>
      {studio && (
        <div
          className={styles.divider}
          role="separator"
          tabIndex={0}
          aria-orientation="vertical"
          aria-label="Chiều rộng trình soạn thảo"
          aria-valuemin={34}
          aria-valuemax={66}
          aria-valuenow={split}
          onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
          onPointerMove={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) {
              const box =
                e.currentTarget.parentElement!.getBoundingClientRect();
              resize((100 * (e.clientX - box.left)) / box.width);
            }
          }}
          onDoubleClick={() => resize(52)}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
              e.preventDefault();
              resize(split + (e.key === "ArrowLeft" ? -2 : 2));
            }
          }}
        >
          <GripVertical size={16} />
        </div>
      )}
      <div className={styles.results} data-narrow={narrow}>
        <div className={styles.previewHead}>
          <h2>Kết quả chạy thử</h2>
          {studio && (
            <div>
              <button
                aria-label="Xem toàn chiều rộng"
                aria-pressed={!narrow}
                onClick={() => setNarrow(false)}
              >
                <Monitor size={18} />
              </button>
              <button
                aria-label="Xem ở chiều rộng 375px"
                aria-pressed={narrow}
                onClick={() => setNarrow(true)}
              >
                <Smartphone size={18} />
              </button>
            </div>
          )}
        </div>
        {result && result.source !== JSON.stringify(source) && (
          <div className={styles.stale} role="status">
            Mã đã thay đổi. Chạy lại để cập nhật kết quả.
          </div>
        )}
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
            <Terminal size={34} aria-hidden="true" />
            <strong>Sẵn sàng xem kết quả</strong>
            <p>
              Nhấn <kbd>Ctrl</kbd> + <kbd>Enter</kbd> trong vùng soạn thảo hoặc
              chọn Chạy thử.
            </p>
          </div>
        )}
        {studio && (
          <div className={styles.tip}>
            <Terminal size={16} /> Dùng <code>console.log()</code> để in giá trị
            trong khung này.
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
