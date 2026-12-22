"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import styles from "./lesson-reading-position.module.css";

const readingLine = 96;

function store(key: string, value: string | null) {
  try {
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, value);
  } catch {
    // Browser settings can disable session storage.
  }
}

export function LessonReadingPosition({
  children,
  storageKey,
}: {
  children: ReactNode;
  storageKey: string | null;
}) {
  const content = useRef<HTMLDivElement>(null);
  const [settings, setSettings] = useState<{
    key: string;
    enabled: boolean;
    resume: number;
  }>();
  const active = settings?.key === storageKey ? settings : undefined;

  useEffect(() => {
    if (!storageKey) return;
    const frame = requestAnimationFrame(() => {
      try {
        const stored = sessionStorage.getItem(storageKey);
        const offset = Number(stored);
        setSettings({
          key: storageKey,
          enabled: stored !== "off",
          resume: Number.isFinite(offset) && offset > 0 ? offset : 0,
        });
      } catch {
        setSettings(undefined);
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [storageKey]);

  useEffect(() => {
    if (!storageKey || !active?.enabled) return;
    let frame = 0;
    function remember() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const bounds = content.current?.getBoundingClientRect();
        if (!bounds || !storageKey) return;
        const offset = Math.round(readingLine - bounds.top);
        if (offset >= readingLine && bounds.bottom > readingLine)
          store(storageKey, String(offset));
      });
    }
    window.addEventListener("scroll", remember, { passive: true });
    return () => {
      window.removeEventListener("scroll", remember);
      cancelAnimationFrame(frame);
    };
  }, [storageKey, active?.enabled]);

  function changeSetting(enabled: boolean) {
    if (!storageKey) return;
    store(storageKey, enabled ? null : "off");
    setSettings({ key: storageKey, enabled, resume: 0 });
  }

  return (
    <>
      {active && (
        <div
          className={styles.controls}
          role="group"
          aria-label="Vị trí đọc trong tab"
        >
          <label>
            <input
              type="checkbox"
              checked={active.enabled}
              onChange={(event) => changeSetting(event.target.checked)}
            />
            Lưu vị trí bài này trong tab
          </label>
          {active.enabled && (
            <div>
              {active.resume > 0 && (
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={() => {
                    const bounds = content.current?.getBoundingClientRect();
                    if (!bounds) return;
                    window.scrollTo({
                      top:
                        window.scrollY +
                        bounds.top +
                        Math.min(active.resume, bounds.height) -
                        readingLine,
                      behavior: "instant",
                    });
                  }}
                >
                  Tiếp tục từ vị trí đã lưu
                </button>
              )}
              <button
                type="button"
                className="text-link"
                onClick={() => changeSetting(true)}
              >
                Xóa vị trí
              </button>
            </div>
          )}
        </div>
      )}
      <div ref={content}>{children}</div>
    </>
  );
}
