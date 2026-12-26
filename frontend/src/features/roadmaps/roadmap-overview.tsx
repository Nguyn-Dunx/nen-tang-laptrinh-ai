"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BookOpen } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ErrorState, LoadingState } from "@/components/feedback";
import { PageNavigation } from "@/components/page-navigation";
import { useAuth } from "@/features/auth/use-auth";
import { learningQueries } from "@/features/learning/learning-api";
import { catalogQueries, coursePath } from "@/lib/catalog";
import { api } from "@/lib/api/client";
import type { LearningPathPage } from "./learning-path-api";
import { PublishedRoadmap } from "./published-roadmap";
import { roadmapExample } from "./roadmap-example";
import { RoadmapExplorer } from "./roadmap-explorer";
import styles from "./roadmap.module.css";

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

// Suggested practice for the sample only. Published paths always use their own resources.
const examples: Record<string, string> = {
  logic: "thuat-toan-can-ban",
  web: "html-nhap-mon",
  python: "python-co-ban",
  frontend: "javascript-can-ban",
  data: "sql-nhap-mon",
  delivery: "git-co-ban",
  design: "http-va-rest-api",
};
function DemoRoadmap() {
  const { user } = useAuth();
  const [id, setId] = useState(roadmapExample.nodes[0].id);
  const node = roadmapExample.nodes.find((item) => item.id === id)!;
  const courses = useQuery(catalogQueries.courses());
  const course = courses.data?.items.find((c) => c.slug === examples[id]);
  const learning = useQuery({
    ...learningQueries.course(user?.id, "python-co-ban"),
    enabled: Boolean(
      user && courses.data?.items.some((c) => c.slug === "python-co-ban"),
    ),
  });
  const progress = new Map<string, number>();
  if (learning.data) progress.set("python", learning.data.percent);
  return (
    <RoadmapExplorer
      example
      draft={roadmapExample}
      node={node}
      progress={progress}
      onSelect={setId}
      artSlug={examples[id]}
    >
      {course && (
        <Link className="button button-primary" href={coursePath(course.slug)}>
          <BookOpen size={16} aria-hidden />
          {node.courseSlug ? "Mở khóa học" : course.title}
          <ArrowRight size={16} aria-hidden />
        </Link>
      )}
      {id === "web" && (
        <Link className="text-link" href="/playground">
          Mở Web Try it <ArrowRight size={16} aria-hidden />
        </Link>
      )}
    </RoadmapExplorer>
  );
}
