"use client";

import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import { diffMarkdown } from "./line-diff";
import styles from "./admin-content-review.module.css";

export function ContentDiff({
  oldTitle,
  newTitle,
  oldText,
  newText,
}: {
  oldTitle: string;
  newTitle: string;
  oldText: string;
  newText: string;
}) {
  const result = useMemo(() => diffMarkdown(oldText, newText), [oldText, newText]);
  const [expanded, setExpanded] = useState<Set<number>>(() => new Set());
  const changes = useRef<Array<HTMLElement | null>>([]);
  const activeChange = useRef(-1);
  const hasChanges = result.added > 0 || result.removed > 0 || oldTitle !== newTitle;

  function moveChange(direction: -1 | 1) {
    if (!changes.current.length) return;
    activeChange.current =
      (activeChange.current + direction + changes.current.length) % changes.current.length;
    const target = changes.current[activeChange.current];
    target?.scrollIntoView({ block: "center", behavior: "smooth" });
    target?.focus();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "n" || event.key === "p") {
      event.preventDefault();
      moveChange(event.key === "n" ? 1 : -1);
    }
  }

  if (!hasChanges) return <p className={styles.diffEmpty}>Không có khác biệt nội dung.</p>;
  let changeIndex = 0;
  return (
    <section className={styles.diffPanel} aria-label="Khác biệt nội dung Markdown">
      <div className={styles.diffSummary}>
        <strong>
          +{result.added} dòng thêm, −{result.removed} dòng xóa
        </strong>
        {oldTitle !== newTitle && (
          <span>Tiêu đề: «{oldTitle}» → «{newTitle}»</span>
        )}
        <div className={styles.diffNavigation}>
          <button type="button" onClick={() => moveChange(-1)}>Thay đổi trước</button>
          <button type="button" onClick={() => moveChange(1)}>Tới thay đổi tiếp theo</button>
          <span>Phím tắt n / p khi vùng diff được focus</span>
        </div>
      </div>
      <div className={styles.diffViewport} tabIndex={0} onKeyDown={handleKeyDown}>
        <ol className={styles.diffList}>
          {result.hunks.map((hunk, hunkIndex) => {
            const isExpanded = expanded.has(hunkIndex);
            return (
              <li className={styles.diffHunk} key={`${hunkIndex}-${hunk.lines[0]?.oldNo ?? hunk.lines[0]?.newNo ?? 0}`}>
                {hunk.lines.map((line, lineIndex) => {
                  const isChange = line.kind !== "same";
                  const currentChange = isChange ? changeIndex++ : -1;
                  const trailing = isChange && /\s+$/.test(line.text);
                  return (
                    <div
                      className={`${styles.diffLine} ${line.kind === "add" ? styles.diffAdded : line.kind === "del" ? styles.diffRemoved : ""}`}
                      key={`${line.kind}-${line.oldNo ?? ""}-${line.newNo ?? ""}-${lineIndex}`}
                      ref={isChange ? (element) => { changes.current[currentChange] = element; } : undefined}
                      tabIndex={isChange ? -1 : undefined}
                    >
                      <span className={styles.diffLineNumber} aria-hidden="true">{line.oldNo ?? ""}</span>
                      <span className={styles.diffLineNumber} aria-hidden="true">{line.newNo ?? ""}</span>
                      <span className={styles.diffMarker} aria-hidden="true">{line.kind === "add" ? "+" : line.kind === "del" ? "−" : " "}</span>
                      {isChange && <span className={styles.diffScreenReader}>{line.kind === "add" ? "Thêm:" : "Xóa:"}</span>}
                      <code>{line.text}{trailing && <span className={styles.diffTrailing} aria-label="khoảng trắng cuối dòng">·</span>}</code>
                    </div>
                  );
                })}
                {hunk.collapsed && hunk.hiddenLines && (
                  <>
                    {isExpanded && hunk.hiddenLines.map((line, index) => (
                      <div className={styles.diffLine} key={`hidden-${hunkIndex}-${index}`}>
                        <span className={styles.diffLineNumber} aria-hidden="true">{line.oldNo}</span>
                        <span className={styles.diffLineNumber} aria-hidden="true">{line.newNo}</span>
                        <span className={styles.diffMarker} aria-hidden="true"> </span><code>{line.text}</code>
                      </div>
                    ))}
                    <button
                      type="button"
                      className={styles.diffExpand}
                      onClick={() => setExpanded((previous) => {
                        const next = new Set(previous);
                        if (next.has(hunkIndex)) next.delete(hunkIndex);
                        else next.add(hunkIndex);
                        return next;
                      })}
                    >
                      {isExpanded ? "Thu gọn dòng không đổi" : `Hiện ${hunk.collapsed} dòng không đổi`}
                    </button>
                  </>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
