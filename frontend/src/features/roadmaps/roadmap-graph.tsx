"use client";

import {
  AlertTriangle,
  ArrowUpRight,
  BrainCircuit,
  PanelsTopLeft,
  Database,
  Rocket,
  Network,
  AppWindow,
  CodeXml,
  ChevronRight,
  BookOpen,
  FileCode,
  Terminal,
  Braces,
  Clock,
  Compass,
  GitBranch,
  GripVertical,
  Layers3,
  Orbit,
} from "lucide-react";
import Image from "next/image";
import { useId, useLayoutEffect, useRef, useState } from "react";
import {
  roadmapLevels,
  type RoadmapDraft,
  type RoadmapEdge,
  type RoadmapLevel,
} from "./roadmap-model";
import styles from "./roadmap.module.css";

const levelIcons = [Compass, Braces, GitBranch, Layers3, Orbit];

const sampleIcons = new Map<string, typeof Compass>(
  Object.entries({
    logic: BrainCircuit,
    web: PanelsTopLeft,
    python: CodeXml,
    frontend: AppWindow,
    data: Database,
    delivery: Rocket,
    design: Network,
  }),
);
type DrawnEdge = RoadmapEdge & { path: string };

export function RoadmapGraph({
  draft,
  selection,
  onSelect,
  onMove,
  progress,
  unavailableNodes,
  list = false,
}: {
  draft: RoadmapDraft;
  selection: string | undefined;
  onSelect: (id: string) => void;
  onMove?: (id: string, level: RoadmapLevel, before?: string) => void;
  progress?: ReadonlyMap<string, number>;
  list?: boolean;
  unavailableNodes?: ReadonlySet<string>;
}) {
  const canvas = useRef<HTMLDivElement>(null);
  const [paths, setPaths] = useState<DrawnEdge[]>([]);
  const [dragging, setDragging] = useState<string | null>(null);
  const [destination, setDestination] = useState<string | null>(null);
  const graphId = useId();

  useLayoutEffect(() => {
    const element = canvas.current;
    if (!element || list) return;
    let frame = 0;
    const nodes = Array.from(
      element.querySelectorAll<HTMLElement>("[data-roadmap-node]"),
    );
    const labels = Array.from(
      element.querySelectorAll<HTMLElement>("[data-level-label]"),
    );
    function measure() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!element) return;
        const bounds = element.getBoundingClientRect();
        const left = bounds.left + element.clientLeft,
          top = bounds.top + element.clientTop;
        const boxes = new Map(
          nodes.map((node) => [
            node.dataset.roadmapNode,
            node.getBoundingClientRect(),
          ]),
        );
        // At small widths the level names sit between rows. Keep both ends of
        // each curve in the clear space to their right, including after font load.
        const clearX = Math.max(
          0,
          ...labels.map((label) => label.getBoundingClientRect().right + 10),
        );
        const anchor = (box: DOMRect) =>
          Math.min(box.right - 10, Math.max(clearX, box.left + box.width / 2)) -
          left;
        const next = draft.edges.flatMap(({ from, to }) => {
          const start = boxes.get(from);
          const end = boxes.get(to);
          if (!start || !end) return [];
          const sideBySide = Math.abs(start.top - end.top) < 10;
          if (sideBySide) {
            const rightward = end.left > start.left;
            const x1 = (rightward ? start.right : start.left) - left;
            const x2 = (rightward ? end.left : end.right) - left;
            const y = start.top + start.height / 2 - top;
            return [{ from, to, path: `M ${x1} ${y} H ${x2}` }];
          }
          const down = start.top < end.top;
          const x1 = anchor(start);
          const y1 = (down ? start.bottom : start.top) - top;
          const x2 = anchor(end);
          const y2 = (down ? end.top : end.bottom) - top;
          const mid = (y1 + y2) / 2;
          return [
            {
              from,
              to,
              path: `M ${x1} ${y1} C ${x1} ${mid}, ${x2} ${mid}, ${x2} ${y2}`,
            },
          ];
        });
        setPaths(next);
      });
    }
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    [...nodes, ...labels].forEach((item) => observer.observe(item));
    measure();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [draft, list]);

  return (
    <div
      ref={canvas}
      className={styles.canvas}
      data-mode={onMove ? "edit" : list ? "list" : "map"}
      aria-label={list ? "Danh sách lộ trình" : "Sơ đồ lộ trình"}
      role="region"
    >
      {!onMove && !list && (
        <Image
          src="/sky/trail.png"
          alt=""
          width={1536}
          height={1024}
          sizes="(max-width:900px) 100vw, 65vw"
          className={styles.panorama}
        />
      )}
      {!list && (
        <svg className={styles.edges} aria-hidden="true">
          <defs>
            <marker
              id={`${graphId}-edge`}
              viewBox="0 0 8 8"
              refX="8"
              refY="4"
              markerWidth="5"
              markerHeight="5"
              orient="auto"
            >
              <path d="M 0 0 L 8 4 L 0 8 z" fill="context-stroke" />
            </marker>
          </defs>
          {paths.map(({ from, to, path }) => (
            <path
              key={`${from}/${to}/${from === selection ? "out" : to === selection ? "in" : ""}`}
              pathLength={1}
              className={
                from === selection || to === selection
                  ? styles.activeEdge
                  : undefined
              }
              d={path}
              markerEnd={`url(#${graphId}-edge)`}
            />
          ))}
        </svg>
      )}
      {roadmapLevels.map((level, index) => {
        const Icon = levelIcons[index];
        const nodes = draft.nodes.filter((node) => node.level === level);
        if (!onMove && !nodes.length) return null;
        return (
          <section
            key={level}
            aria-label={level}
            className={styles.level}
            data-level={level}
            data-destination={destination === level || undefined}
            onDragOver={
              onMove
                ? (event) => {
                    event.preventDefault();
                    event.dataTransfer.dropEffect = "move";
                    setDestination(level);
                  }
                : undefined
            }
            onDrop={
              onMove
                ? (event) => {
                    event.preventDefault();
                    const target = (
                      event.target as HTMLElement
                    ).closest<HTMLElement>("[data-roadmap-node]");
                    if (dragging)
                      onMove(dragging, level, target?.dataset.roadmapNode);
                    setDragging(null);
                    setDestination(null);
                  }
                : undefined
            }
          >
            <div data-level-label className={styles.levelLabel}>
              {onMove ? (
                <Icon size={18} aria-hidden="true" />
              ) : (
                <span aria-hidden>{index + 1}</span>
              )}
              <h3>{level}</h3>
            </div>
            <div className={styles.nodeGrid}>
              {nodes.map((node) => {
                const SymbolIcon =
                  sampleIcons.get(node.id) ??
                  (node.exerciseId
                    ? Terminal
                    : node.lessonSlug
                      ? FileCode
                      : BookOpen);
                const percent = progress?.get(node.id);
                const unavailable = unavailableNodes?.has(node.id) ?? false;
                return (
                  <div
                    key={node.id}
                    data-roadmap-node={node.id}
                    data-selected={selection === node.id || undefined}
                    data-unavailable={unavailable || undefined}
                    className={styles.node}
                  >
                    {onMove && (
                      <span
                        aria-hidden="true"
                        draggable
                        className={styles.grip}
                        onDragStart={(event) => {
                          event.dataTransfer.setData("text/plain", node.id);
                          event.dataTransfer.effectAllowed = "move";
                          setDragging(node.id);
                        }}
                        onDragEnd={() => {
                          setDragging(null);
                          setDestination(null);
                        }}
                      >
                        <GripVertical size={17} />
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => onSelect(node.id)}
                      aria-pressed={selection === node.id}
                    >
                      {!onMove && (
                        <span className={styles.skillIcon}>
                          <SymbolIcon size={21} aria-hidden />
                        </span>
                      )}
                      <span>{node.title}</span>
                      {onMove ? (
                        <ArrowUpRight size={16} aria-hidden="true" />
                      ) : (
                        <ChevronRight
                          size={17}
                          aria-hidden
                          className={styles.pointer}
                        />
                      )}
                    </button>
                    {(node.durationMinutes != null || unavailable) && (
                      <div className={styles.nodeMeta}>
                        {node.durationMinutes != null && (
                          <span className={styles.nodeDuration}>
                            <Clock size={12} aria-hidden="true" />
                            {node.durationMinutes} phút
                          </span>
                        )}
                        {unavailable && (
                          <span
                            className={styles.nodeWarning}
                            title="Tài nguyên chưa xuất bản hoặc không khả dụng"
                          >
                            <AlertTriangle size={12} aria-hidden="true" />
                            Chưa xuất bản
                          </span>
                        )}
                      </div>
                    )}
                    {percent !== undefined && (
                      <div className={styles.nodeProgress}>
                        <progress
                          value={percent}
                          max={100}
                          aria-label={`Tiến độ ${node.title}`}
                        />
                        <span>{percent}%</span>
                      </div>
                    )}
                  </div>
                );
              })}
              {nodes.length === 0 && (
                <p className={styles.emptyLevel}>Chưa có nút</p>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
