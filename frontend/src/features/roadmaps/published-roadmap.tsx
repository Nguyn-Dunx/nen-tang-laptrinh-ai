"use client";
import { ReadingLinks } from "@/features/blog/reading-links";

import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { ErrorState, LoadingState } from "@/components/feedback";
import { useAuth } from "@/features/auth/use-auth";
import { api } from "@/lib/api/client";
import { coursePath, lessonPath } from "@/lib/catalog";
import {
  fromLearningPath,
  ownRoadmapPath,
  publicRoadmapPath,
  type LearningPathProgress,
  type PublishedLearningPath,
} from "./learning-path-api";
import { RoadmapExplorer } from "./roadmap-explorer";
import { PlacementForm } from "./placement-form";

export function PublishedRoadmap({
  slug,
  initialNode,
}: {
  slug: string;
  initialNode?: string;
}) {
  const path = useQuery({
    queryKey: ["learning-path-public", slug],
    queryFn: ({ signal }) =>
      api.get<PublishedLearningPath>(publicRoadmapPath(slug), { signal }),
  });
  if (path.isPending) return <LoadingState label="Đang tải sơ đồ lộ trình…" />;
  if (path.isError)
    return <ErrorState error={path.error} retry={() => void path.refetch()} />;
  return (
    <GraphDetails
      key={path.data.id + ":" + (initialNode ?? "")}
      path={path.data}
      initialNode={initialNode}
    />
  );
}

function GraphDetails({
  path,
  initialNode,
}: {
  path: PublishedLearningPath;
  initialNode?: string;
}) {
  const { user } = useAuth();
  const explorer = useRef<HTMLDivElement>(null);
  const [nodeId, setNodeId] = useState<string | undefined>(initialNode);
  const client = useQueryClient();
  const mark = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      api.put<LearningPathProgress>(
        ownRoadmapPath(path.id) + "/nodes/" + encodeURIComponent(id),
        { version: path.version, status },
      ),
    onSuccess: (value) => {
      client.setQueryData(
        ["learning-path-progress", user?.id, path.id, path.version],
        value,
      );
      void client.invalidateQueries({ queryKey: ["resume-node", user?.id] });
    },
  });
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
  const node = path.nodes.find((item) => item.id === nodeId) ?? path.nodes[0];
  const active = draft.nodes.find((item) => item.id === node?.id);
  if (!node || !active) return <p>Lộ trình chưa có nút khả dụng.</p>;
  const status = progress.data?.nodes.find((n) => n.nodeId === node.id)?.status;
  let href: string | null = null;
  const { type, courseSlug, lessonSlug, exerciseId } = node.resource;
  if (node.available) {
    if (type === "COURSE" && courseSlug) href = coursePath(courseSlug);
    else if (type === "LESSON" && courseSlug && lessonSlug)
      href = lessonPath(courseSlug, lessonSlug);
    else if (type === "EXERCISE" && exerciseId)
      href = "/exercises/" + exerciseId;
  }
  return (
    <>
      {progress.isError && (
        <ErrorState
          error={progress.error}
          retry={() => void progress.refetch()}
        />
      )}
      <div ref={explorer}>
        <RoadmapExplorer
          draft={draft}
          node={active}
          progress={percentages}
          percent={progress.data?.percent}
          onSelect={setNodeId}
        >
          {href && (
            <Link className="button button-primary" href={href}>
              {type === "COURSE"
                ? "Mở khóa học"
                : type === "LESSON"
                  ? "Mở bài học"
                  : "Mở bài tập"}
            </Link>
          )}
          {user && node.available && status && status !== "COMPLETED" && (
            <div className="node-choice">
              <span>
                {status === "SKIPPED"
                  ? "Đã bỏ qua · không cộng điểm"
                  : status === "IN_PROGRESS"
                    ? "Đang học"
                    : "Chưa học"}
              </span>
              <div>
                <button
                  type="button"
                  disabled={mark.isPending}
                  onClick={() =>
                    mark.mutate({ id: node.id, status: "IN_PROGRESS" })
                  }
                >
                  Học tiếp từ đây
                </button>
                <button
                  type="button"
                  disabled={mark.isPending}
                  onClick={() =>
                    mark.mutate({
                      id: node.id,
                      status: status === "SKIPPED" ? "AUTO" : "SKIPPED",
                    })
                  }
                >
                  {status === "SKIPPED" ? "Học lại" : "Bỏ qua"}
                </button>
              </div>
              {mark.isError && (
                <p role="alert">
                  Chưa lưu được. Tải lại lộ trình để kiểm tra phiên bản.
                </p>
              )}
            </div>
          )}
          {href && type === "LESSON" && <ReadingLinks href={href} />}
          {!node.available && <p>Tài nguyên đang được cập nhật.</p>}
        </RoadmapExplorer>
      </div>
      {path.hasPlacement &&
        (user ? (
          <PlacementForm
            key={user.id + "-" + path.version}
            path={path}
            userId={user.id}
            goTo={(id) => {
              setNodeId(id);
              requestAnimationFrame(() => {
                const skill =
                  explorer.current?.querySelector<HTMLButtonElement>(
                    "[data-selected] button",
                  );
                skill?.focus({ preventScroll: true });
                skill?.scrollIntoView({ block: "center" });
              });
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
