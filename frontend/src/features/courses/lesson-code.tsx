"use client";

import { classHighlighter, highlightTree } from "@lezer/highlight";
import { parser as python } from "@lezer/python";
import { parser as js } from "@lezer/javascript";
import { parser as css } from "@lezer/css";
import { parser as html } from "@lezer/html";
import { Check, Copy } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";

const parsers = new Map([
  ["python", python],
  ["javascript", js],
  ["js", js],
  ["css", css],
  ["html", html],
]);
function highlight(language: string, text: string) {
  const parser = parsers.get(language);
  if (!parser || text.length > 20000) return text;
  const nodes: ReactNode[] = [];
  let start = 0;
  highlightTree(parser.parse(text), classHighlighter, (from, to, classes) => {
    if (from > start) nodes.push(text.slice(start, from));
    nodes.push(
      <span className={classes} key={from}>
        {text.slice(from, to)}
      </span>,
    );
    start = to;
  });
  nodes.push(text.slice(start));
  return nodes;
}

export function LessonCode({
  text,
  language,
}: {
  text: string;
  language: string;
}) {
  const [state, setState] = useState<"idle" | "ok" | "failed">("idle");
  const tokens = useMemo(() => highlight(language, text), [text, language]);
  useEffect(() => {
    if (state === "idle") return;
    const timer = setTimeout(() => setState("idle"), 2600);
    return () => clearTimeout(timer);
  }, [state]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState("ok");
    } catch {
      setState("failed");
    }
  }
  return (
    <figure className="lesson-code">
      <figcaption>
        <span>
          {language === "text" ? "Kết quả" : language.toUpperCase() || "Mã mẫu"}
        </span>
        <button type="button" onClick={copy} aria-live="polite">
          {state === "ok" ? <Check size={14} /> : <Copy size={14} />}
          {state === "failed"
            ? "Hãy chọn và sao chép thủ công"
            : state === "ok"
              ? "Đã sao chép"
              : "Sao chép"}
        </button>
      </figcaption>
      <pre>
        <code>{tokens}</code>
      </pre>
    </figure>
  );
}
