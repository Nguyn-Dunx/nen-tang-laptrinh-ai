"use client";

import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Clock,
  List,
  Network,
} from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { CourseArt } from "@/features/courses/course-art";
import { RoadmapGraph } from "./roadmap-graph";
import {
  roadmapLevels,
  type RoadmapDraft,
  type RoadmapNode,
} from "./roadmap-model";
import s from "./roadmap.module.css";

export function RoadmapExplorer({
  draft,
  node,
  onSelect,
  progress,
  artSlug,
  children,
  example = false,
  percent,
}: {
  draft: RoadmapDraft;
  node: RoadmapNode;
  onSelect: (id: string) => void;
  progress: ReadonlyMap<string, number>;
  artSlug?: string;
  children: ReactNode;
  example?: boolean;
  percent?: number;
}) {
  const [list, setList] = useState(false);
  const panel = useRef<HTMLElement>(null);
  const map = useRef<HTMLDivElement>(null);
  const levels = roadmapLevels.filter((level) =>
    draft.nodes.some((n) => n.level === level),
  );
  const previous = new Set(
    draft.edges.filter((e) => e.to === node.id).map((e) => e.from),
  );
  const next = new Set(
    draft.edges.filter((e) => e.from === node.id).map((e) => e.to),
  );
  function showDetails(id: string) {
    onSelect(id);
    requestAnimationFrame(() => {
      const target = panel.current;
      if (!target) return;
      const bounds = target.getBoundingClientRect();
      if (
        window.matchMedia("(max-width: 900px)").matches ||
        bounds.top > window.innerHeight - 230 ||
        bounds.bottom < 180
      ) {
        target.focus({ preventScroll: true });
        target.scrollIntoView({ block: "start" });
      }
    });
  }
  function returnToMap() {
    const button = map.current?.querySelector<HTMLButtonElement>(
      "[data-selected] button",
    );
    button?.focus({ preventScroll: true });
    button?.scrollIntoView({ block: "center" });
  }
  function follow(id: string) {
    onSelect(id);
    requestAnimationFrame(() => {
      const target = panel.current;
      target?.focus({ preventScroll: true });
      if (window.matchMedia("(max-width: 900px)").matches)
        target?.scrollIntoView({ block: "start" });
      else
        map.current
          ?.querySelector("[data-selected]")
          ?.scrollIntoView({ block: "nearest" });
    });
  }
  return (
    <>
      <header className={s.explorerHeader}>
        <div>
          <h2>{draft.title}</h2>
          {draft.description && <p>{draft.description}</p>}
          <div className={s.summary}>
            <span>{levels.length} cấp độ</span>
            <span>{draft.nodes.length} kỹ năng</span>
            {example && <span>Sơ đồ minh họa</span>}
            {percent !== undefined && <strong>Tiến độ {percent}%</strong>}
          </div>
        </div>
        <div className={s.views} role="group" aria-label="Cách xem lộ trình">
          <button
            type="button"
            aria-pressed={!list}
            onClick={() => setList(false)}
          >
            <Network size={17} /> Sơ đồ
          </button>
          <button
            type="button"
            aria-pressed={list}
            onClick={() => setList(true)}
          >
            <List size={17} /> Danh sách
          </button>
        </div>
      </header>
      {!example && (
        <nav className="level-jumps" aria-label="Đến cấp độ">
          {levels.map((level) => (
            <button
              type="button"
              key={level}
              aria-pressed={node.level === level}
              onClick={() => {
                const first = draft.nodes.find((n) => n.level === level);
                if (first) follow(first.id);
              }}
            >
              {level}
            </button>
          ))}
        </nav>
      )}
      <div className={s.explorer}>
        <div ref={map} className={s.map}>
          <RoadmapGraph
            draft={draft}
            selection={node.id}
            onSelect={showDetails}
            progress={progress}
            list={list}
          />
        </div>
        <aside
          ref={panel}
          className={s.details}
          aria-label="Năng lực được chọn"
          tabIndex={-1}
        >
          <div className={s.picture} key={node.id}>
            <CourseArt
              course={{ slug: artSlug ?? node.courseSlug, title: node.title }}
            />
          </div>
          <div className={s.detailBody}>
            <div aria-live="polite" aria-atomic="true">
              <h2>{node.title}</h2>
              <div className={s.meta}>
                <span>{node.level}</span>
                {node.durationMinutes != null && (
                  <span>
                    <Clock size={14} />
                    Thời lượng dự kiến: {node.durationMinutes} phút
                  </span>
                )}
                {progress.has(node.id) && (
                  <span>Đã học {progress.get(node.id)}%</span>
                )}
              </div>
              <p>{node.description}</p>
            </div>
            <div className={s.open}>{children}</div>
            {(
              [
                ["Tiên quyết", previous, ArrowUp],
                ["Bước tiếp theo", next, ArrowDown],
              ] as const
            ).map(([label, ids, Icon]) => (
              <div key={label} className={s.related}>
                <h3>
                  <Icon size={15} aria-hidden />
                  {label}
                </h3>
                {ids.size ? (
                  draft.nodes
                    .filter((n) => ids.has(n.id))
                    .map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => follow(item.id)}
                      >
                        {item.title}
                        <ArrowRight size={16} aria-hidden />
                      </button>
                    ))
                ) : (
                  <p>
                    {ids === previous
                      ? "Có thể bắt đầu tại đây."
                      : "Bạn đã đến cuối nhánh này."}
                  </p>
                )}
              </div>
            ))}
            <button className={s.return} type="button" onClick={returnToMap}>
              <ArrowLeft size={16} />
              Quay lại {list ? "danh sách" : "sơ đồ"}
            </button>
          </div>
        </aside>
      </div>
    </>
  );
}
