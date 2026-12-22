"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BookOpen, GitBranch } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { ErrorState, LoadingState } from "@/components/feedback";
import { PageNavigation } from "@/components/page-navigation";
import { useAuth } from "@/features/auth/use-auth";
import { learningQueries } from "@/features/learning/learning-api";
import { catalogQueries, coursePath } from "@/lib/catalog";
import { api } from "@/lib/api/client";
import type { LearningPathPage } from "./learning-path-api";
import { PublishedRoadmap } from "./published-roadmap";
import { roadmapExample } from "./roadmap-example";
import { RoadmapGraph } from "./roadmap-graph";
import {
  RoadmapLegend,
  RoadmapList,
  RoadmapStart,
  RoadmapViewControls,
} from "./roadmap-list";
import styles from "./roadmap.module.css";

const exampleStarts = new Set(
  roadmapExample.nodes
    .filter(({ id }) => !roadmapExample.edges.some(({ to }) => to === id))
    .map(({ id }) => id),
);

export function RoadmapOverview() {
  const [page, setPage] = useState(0);
  const [slug, setSlug] = useState("");
  const paths = useQuery({
    queryKey: ["learning-path-public", "list", page],
    queryFn: ({ signal }) =>
      api.get<LearningPathPage>("/learning-paths?page=" + page, { signal }),
  });
  if (paths.isPending)
    return <LoadingState label="Đang tải các lộ trình học…" />;
  if (paths.isError)
    return (
      <ErrorState error={paths.error} retry={() => void paths.refetch()} />
    );
  if (!paths.data.items.length && page === 0) return <DemoRoadmap />;
  const selected =
    paths.data.items.find((item) => item.slug === slug) ?? paths.data.items[0];
  return (
    <>
      <header className={styles.headline}>
        <h1>Lộ trình học</h1>
      </header>
      <label className="form-field">
        <span>Lộ trình công khai</span>
        <select
          className="input"
          value={selected?.slug ?? ""}
          onChange={({ target }) => setSlug(target.value)}
        >
          {paths.data.items.map((item) => (
            <option key={item.slug} value={item.slug}>
              {item.title}
            </option>
          ))}
        </select>
      </label>
      <PageNavigation {...paths.data} onPage={setPage} />
      {selected && <PublishedRoadmap slug={selected.slug} />}
    </>
  );
}

function DemoRoadmap() {
  const { user } = useAuth();
  const [id, setId] = useState(roadmapExample.nodes[0].id);
  const [view, setView] = useState<"graph" | "list">("graph");
  const details = useRef<HTMLElement>(null);
  const node = roadmapExample.nodes.find((item) => item.id === id)!;
  const course = useQuery(catalogQueries.course("python-co-ban"));
  const learning = useQuery({
    ...learningQueries.course(user?.id, "python-co-ban"),
    enabled: Boolean(user && course.data),
  });
  const progress = new Map<string, number>();
  if (learning.data) progress.set("python", learning.data.percent);
  const prerequisite = roadmapExample.nodes.filter((item) =>
    roadmapExample.edges.some(
      ({ from, to }) => from === item.id && to === node.id,
    ),
  );
  const next = roadmapExample.nodes.filter((item) =>
    roadmapExample.edges.some(
      ({ from, to }) => from === node.id && to === item.id,
    ),
  );
  const linkedCourse = node.courseSlug && course.data?.slug === node.courseSlug;
  const courseStatus = !learning.isSuccess
    ? undefined
    : learning.data.percent === 100
      ? "COMPLETED"
      : learning.data.lessons.some(({ status }) => status !== "NOT_STARTED")
        ? "IN_PROGRESS"
        : "NOT_STARTED";

  return (
    <>
      <header className={styles.headline}>
        <h1>Lộ trình học</h1>
        <p>
          Khám phá các năng lực từ nhập môn đến thiết kế hệ thống. Chọn một nút
          để xem nội dung và các bước tiên quyết.
        </p>
      </header>
      <div className={styles.intro}>
        <h2>{roadmapExample.title}</h2>
        <span className={styles.badge}>Sơ đồ minh họa</span>
      </div>
      <RoadmapViewControls view={view} onChange={setView} />
      <RoadmapLegend />
      {view === "list" ? (
        <RoadmapList
          draft={roadmapExample}
          starts={exampleStarts}
          getNodeDetails={(nodeId) => {
            if (nodeId === "web") return { href: "/playground" };
            if (nodeId === "python" && course.data)
              return {
                href: coursePath(course.data.slug),
                status: courseStatus,
              };
            return { href: null };
          }}
        />
      ) : (
        <div className={styles.layout}>
          <RoadmapGraph
            draft={roadmapExample}
            selection={id}
            progress={progress}
            startingNodes={exampleStarts}
            onSelect={(nextId) => {
              setId(nextId);
              if (window.matchMedia("(max-width: 900px)").matches)
                requestAnimationFrame(() =>
                  details.current?.scrollIntoView({ block: "nearest" }),
                );
            }}
          />
          <aside
            ref={details}
            className={styles.inspector}
            aria-label="Năng lực được chọn"
          >
            <div aria-live="polite">
              <span className={styles.badge}>{node.level}</span>
              {exampleStarts.has(node.id) && <RoadmapStart />}
              <h2>{node.title}</h2>
              <p>{node.description}</p>
            </div>
            {linkedCourse ? (
              <Link
                className="button button-primary"
                href={coursePath(node.courseSlug)}
              >
                <BookOpen size={16} aria-hidden="true" /> Mở khóa học
              </Link>
            ) : node.id === "web" ? (
              <Link className="button button-secondary" href="/playground">
                Mở Web Try it <ArrowRight size={16} aria-hidden="true" />
              </Link>
            ) : null}
            <div className={styles.connections}>
              {(
                [
                  ["Tiên quyết", prerequisite],
                  ["Bước tiếp theo", next],
                ] as const
              ).map(([label, nodes]) => (
                <div key={label}>
                  <h3>{label}</h3>
                  {nodes.length ? (
                    <ul>
                      {nodes.map((item) => (
                        <li key={item.id}>
                          <button
                            className={styles.nodeLink}
                            type="button"
                            onClick={() => setId(item.id)}
                          >
                            <GitBranch size={14} aria-hidden="true" />{" "}
                            {item.title}
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p>
                      {label === "Tiên quyết"
                        ? "Có thể bắt đầu tại đây."
                        : "Mốc cuối của nhánh này."}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </aside>
        </div>
      )}
    </>
  );
}
