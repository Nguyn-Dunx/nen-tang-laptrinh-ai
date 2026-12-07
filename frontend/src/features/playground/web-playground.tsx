"use client";

import { Code2, Play } from "lucide-react";
import { useId, useState } from "react";
import {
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
}: {
  initial?: WebSource;
  language?: WebLanguage;
}) {
  const textId = useId();
  const [source, setSource] = useState(initial);
  const [selected, setSelected] = useState(language);
  const [result, setResult] = useState<{ run: number; doc: string } | null>(
    null,
  );
  const tooLong = webLanguages.some(
    (item) => source[item].length > WEB_SOURCE_LIMIT,
  );
  const hasSource = webLanguages.some((item) => Boolean(source[item].trim()));

  function run() {
    if (tooLong || !hasSource) return;
    setResult((previous) => ({
      run: (previous?.run ?? 0) + 1,
      doc: previewDocument(source),
    }));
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
          <button
            type="button"
            className="button button-primary"
            disabled={tooLong || !hasSource}
            onClick={run}
          >
            <Play size={16} aria-hidden="true" /> Chạy thử
          </button>
        </div>
        <label className="sr-only" htmlFor={textId}>
          Mã {labels[selected]}
        </label>
        <textarea
          id={textId}
          className={styles.source}
          rows={14}
          value={source[selected]}
          onChange={(event) =>
            setSource({ ...source, [selected]: event.target.value })
          }
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
        />
        <div className={styles.footer}>
          {tooLong ? (
            <span role="alert">Mỗi vùng mã có tối đa 20.000 ký tự.</span>
          ) : (
            <span>Chạy thử trong trình duyệt.</span>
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

export function WebCodeExample({
  code,
  language,
}: {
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
