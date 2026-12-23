"use client";
import { Maximize2, Minimize2, Minus, Plus } from "lucide-react";
import { useEffect, useRef } from "react";

export function ReaderTools({
  focus,
  size,
  onFocus,
  onSize,
}: {
  focus: boolean;
  size: number;
  onFocus: (v: boolean) => void;
  onSize: (v: number) => void;
}) {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function update() {
      const article = document.querySelector<HTMLElement>(
        ".reading-desk article",
      );
      if (!article || !bar.current) return;
      const bounds = article.getBoundingClientRect();
      const fraction = (innerHeight - bounds.top) / Math.max(1, bounds.height);
      bar.current.style.transform =
        "scaleX(" + Math.max(0, Math.min(fraction, 1)) + ")";
    }
    const observer = new ResizeObserver(update);
    if (location.hash === "#vi-du") {
      const example = document.querySelector<HTMLDetailsElement>(
        ".reading-desk .markdown details",
      );
      if (example) {
        example.open = true;
        example.scrollIntoView();
      }
    }
    observer.observe(document.body);
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    update();
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);
  useEffect(() => {
    if (!focus) return;
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape" && !e.defaultPrevented) onFocus(false);
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [focus, onFocus]);
  return (
    <div className="reader-tools" role="group" aria-label="Tùy chọn đọc">
      <div className="reader-meter" ref={bar} aria-hidden />
      <button
        type="button"
        aria-label="Giảm cỡ chữ"
        disabled={size <= 15}
        onClick={() => onSize(size - 1)}
      >
        <Minus size={15} />
      </button>
      <span aria-live="polite">{size}px</span>
      <button
        type="button"
        aria-label="Tăng cỡ chữ"
        disabled={size >= 21}
        onClick={() => onSize(size + 1)}
      >
        <Plus size={15} />
      </button>
      <button
        type="button"
        aria-pressed={focus}
        onClick={() => onFocus(!focus)}
      >
        {focus ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
        {focus ? "Thoát tập trung" : "Tập trung"}
      </button>
    </div>
  );
}
