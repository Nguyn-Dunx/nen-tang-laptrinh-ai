"use client";

import {
  AlertTriangle,
  ArrowUpRight,
  Braces,
  Clock,
  Compass,
  GitBranch,
  GripVertical,
  Layers3,
  Orbit,
} from "lucide-react";
import { useId, useLayoutEffect, useRef, useState } from "react";
import {
  roadmapLevels,
  type RoadmapDraft,
  type RoadmapEdge,
  type RoadmapLevel,
} from "./roadmap-model";
import { RoadmapStart } from "./roadmap-list";
import styles from "./roadmap.module.css";

const levelIcons = [Compass, Braces, GitBranch, Layers3, Orbit];

type DrawnEdge = RoadmapEdge & { path: string };

export function RoadmapGraph({
  draft,
  selection,
  onSelect,
  onMove,
  progress,
  unavailableNodes,
  startingNodes,
}: {
  draft: RoadmapDraft;
  selection: string | undefined;
  onSelect: (id: string) => void;
  onMove?: (id: string, level: RoadmapLevel, before?: string) => void;
  progress?: ReadonlyMap<string, number>;
  unavailableNodes?: ReadonlySet<string>;
  startingNodes?: ReadonlySet<string>;
}) {
  const canvas = useRef<HTMLDivElement>(null);
  const [paths, setPaths] = useState<DrawnEdge[]>([]);
  const [dragging, setDragging] = useState<string | null>(null);
  const [destination, setDestination] = useState<string | null>(null);
  const graphId = useId();

  useLayoutEffect(() => {
    const element = canvas.current;
    if (!element) return;
    let frame = 0;
    const nodes = Array.from(
      element.querySelectorAll<HTMLElement>("[data-roadmap-node]"),
    );
    function measure() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!element) return;
        const bounds = element.getBoundingClientRect();
        const boxes = new Map(
          nodes.map((node) => [
            node.dataset.roadmapNode,
            node.getBoundingClientRect(),
          ]),
        );
        const next = draft.edges.flatMap(({ from, to }) => {
          const start = boxes.get(from);
          const end = boxes.get(to);
          if (!start || !end) return [];
          const sideBySide = Math.abs(start.top - end.top) < 10;
          if (sideBySide) {
            const rightward = end.left > start.left;
            const x1 = (rightward ? start.right : start.left) - bounds.left;
            const x2 = (rightward ? end.left : end.right) - bounds.left;
            const y = start.top + start.height / 2 - bounds.top;
            return [{ from, to, path: `M ${x1} ${y} H ${x2}` }];
          }
          const down = start.top < end.top;
          const x1 = start.left + start.width / 2 - bounds.left;
          const y1 = (down ? start.bottom : start.top) - bounds.top;
          const x2 = end.left + end.width / 2 - bounds.left;
          const y2 = (down ? end.top : end.bottom) - bounds.top;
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
    nodes.forEach((node) => observer.observe(node));
    measure();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [draft, progress, unavailableNodes]);

  return (
    <div
      ref={canvas}
      className={styles.canvas}
      aria-label="Sơ đồ lộ trình"
      role="region"
    >
      <svg className={styles.edges} aria-hidden="true">
        <defs>
          <marker
            id={`${graphId}-edge`}
            viewBox="0 0 8 8"
            refX="8"
            refY="4"
            markerWidth="7"
            markerHeight="7"
            orient="auto"
          >
            <path d="M 0 0 L 8 4 L 0 8 z" fill="context-stroke" />
          </marker>
        </defs>
        {paths.map(({ from, to, path }) => (
          <path
            key={`${from}/${to}`}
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
      {roadmapLevels.map((level, index) => {
        const Icon = levelIcons[index];
        const nodes = draft.nodes.filter((node) => node.level === level);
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
            <div className={styles.levelLabel}>
              <Icon size={18} aria-hidden="true" />
              <h3>{level}</h3>
            </div>
            <div className={styles.nodeGrid}>
              {nodes.map((node) => {
                const percent = progress?.get(node.id);
                const unavailable = unavailableNodes?.has(node.id) ?? false;
                const starting = startingNodes?.has(node.id);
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
                      <span>{node.title}</span>
                      <ArrowUpRight size={16} aria-hidden="true" />
                    </button>
                    {(node.durationMinutes != null ||
                      unavailable ||
                      starting) && (
                      <div className={styles.nodeMeta}>
                        {starting && <RoadmapStart />}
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
