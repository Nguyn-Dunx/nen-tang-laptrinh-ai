"use client";

import { useQuery } from "@tanstack/react-query";
import { Clock } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ErrorState, LoadingState } from "@/components/feedback";
import { useAuth } from "@/features/auth/use-auth";
import { api } from "@/lib/api/client";
import {
  fromLearningPath,
  levelLabel,
  ownRoadmapPath,
  publicRoadmapPath,
  type LearningPathProgress,
  type PublishedLearningPath,
} from "./learning-path-api";
import { RoadmapGraph } from "./roadmap-graph";
import {
  RoadmapLegend,
  RoadmapList,
  roadmapResourceHref,
  RoadmapStart,
} from "./roadmap-list";
import { PlacementForm } from "./placement-form";
import styles from "./roadmap.module.css";

export function PublishedRoadmap({ slug }: { slug: string }) {
  const path = useQuery({
    queryKey: ["learning-path-public", slug],
    queryFn: ({ signal }) =>
      api.get<PublishedLearningPath>(publicRoadmapPath(slug), { signal }),
  });
  if (path.isPending) return <LoadingState label="Đang tải sơ đồ lộ trình…" />;
  if (path.isError)
    return <ErrorState error={path.error} retry={() => void path.refetch()} />;
  return <GraphDetails key={path.data.id} path={path.data} />;
}

function GraphDetails({ path }: { path: PublishedLearningPath }) {
  const { user } = useAuth();
  const [nodeId, setNodeId] = useState<string>();
  const [view, setView] = useState<"graph" | "list">("graph");
  const draft = useMemo(() => fromLearningPath(path), [path]);
  const progress = useQuery({
    queryKey: ["learning-path-progress", user?.id, path.id, path.version],
    queryFn: ({ signal }) =>
      api.get<LearningPathProgress>(ownRoadmapPath(path.id) + "/progress", {
        signal,
      }),
    enabled: Boolean(user),
  });
  const percentages = new Map(
    progress.data?.nodes
      .filter((item) => item.status !== "UNAVAILABLE")
      .map((item) => [item.nodeId, item.percent]),
  );
  const nodes = new Map(path.nodes.map((node) => [node.id, node]));
  const prerequisites = new Set(path.edges.map(({ toNodeId }) => toNodeId));
  const starts = new Set(
    draft.nodes
      .filter(({ id }) => nodes.get(id)?.available && !prerequisites.has(id))
      .map(({ id }) => id),
  );
  const unavailable = new Set(
    path.nodes.filter((node) => !node.available).map(({ id }) => id),
  );
  const statuses = new Map(
    progress.isSuccess
      ? progress.data.nodes.map(({ nodeId, status }) => [nodeId, status])
      : [],
  );
  const node =
    (nodeId ? nodes.get(nodeId) : undefined) ??
    path.nodes.find(({ id }) => starts.has(id)) ??
    path.nodes[0];
  if (!node) return <p>Lộ trình chưa có nút khả dụng.</p>;
  const href = roadmapResourceHref(node);
  const { type } = node.resource;
  const related = [
    [
      "Tiên quyết",
      path.edges
        .filter(({ toNodeId }) => toNodeId === node.id)
        .map(({ fromNodeId }) => fromNodeId),
    ],
    [
      "Bước tiếp theo",
      path.edges
        .filter(({ fromNodeId }) => fromNodeId === node.id)
        .map(({ toNodeId }) => toNodeId),
    ],
  ] as const;
  return (
    <>
      <div className={styles.intro}>
        <div>
          <h2>{path.title}</h2>
          {path.description && <p>{path.description}</p>}
        </div>
        {progress.data && (
          <span className={styles.badge}>Tiến độ {progress.data.percent}%</span>
        )}
      </div>
      {progress.isError && (
        <ErrorState
          error={progress.error}
          retry={() => void progress.refetch()}
        />
      )}
      <div
        className={styles.viewControls}
        role="group"
        aria-label="Cách xem lộ trình"
      >
        <button
          type="button"
          className="button button-secondary"
          aria-pressed={view === "graph"}
          onClick={() => setView("graph")}
        >
          Sơ đồ
        </button>
        <button
          type="button"
          className="button button-secondary"
          aria-pressed={view === "list"}
          onClick={() => setView("list")}
        >
          Danh sách
        </button>
      </div>
      <RoadmapLegend />
      {view === "list" ? (
        <RoadmapList
          draft={draft}
          nodes={nodes}
          statusesById={statuses}
          starts={starts}
        />
      ) : (
        <div className={styles.layout}>
          <RoadmapGraph
            draft={draft}
            selection={node.id}
            onSelect={setNodeId}
            progress={percentages}
            unavailableNodes={unavailable}
            startingNodes={starts}
          />
          <aside
            id="roadmap-selected-step"
            tabIndex={-1}
            className={styles.inspector}
            aria-label="Năng lực được chọn"
          >
            <div aria-live="polite">
              <div className={styles.inspectorBadges}>
                <span className={styles.badge}>{levelLabel(node.level)}</span>
                {starts.has(node.id) && <RoadmapStart />}
                {node.durationMinutes != null && (
                  <span className={styles.durationBadge}>
                    <Clock size={13} aria-hidden="true" />
                    Thời lượng dự kiến: {node.durationMinutes} phút
                  </span>
                )}
              </div>
              <h2>{node.title}</h2>
              <p>{node.description}</p>
            </div>
            {href && (
              <Link className="button button-primary" href={href}>
                {type === "COURSE"
                  ? "Mở khóa học"
                  : type === "LESSON"
                    ? "Mở bài học"
                    : "Mở bài tập"}
              </Link>
            )}
            {!node.available && <p>Tài nguyên đang được cập nhật.</p>}
            {related.map(([label, ids]) => (
              <div className={styles.connections} key={label}>
                <h3>{label}</h3>
                {ids.length ? (
                  <ul>
                    {ids.map((id) => (
                      <li key={id}>
                        <button
                          className={styles.nodeLink}
                          type="button"
                          onClick={() => setNodeId(id)}
                        >
                          {path.nodes.find((item) => item.id === id)?.title}
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p>Không có nút liên kết.</p>
                )}
              </div>
            ))}
          </aside>
        </div>
      )}
      {path.hasPlacement &&
        (user ? (
          <PlacementForm
            key={user.id + "-" + path.version}
            path={path}
            userId={user.id}
            goTo={(id) => {
              setNodeId(id);
              setView("graph");
            }}
          />
        ) : (
          <Link className="text-link" href="/login?returnTo=%2Froadmaps">
            Đăng nhập để làm bài kiểm tra đầu vào
          </Link>
        ))}
    </>
  );
}
