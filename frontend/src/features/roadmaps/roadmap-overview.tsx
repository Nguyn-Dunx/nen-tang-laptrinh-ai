"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BookOpen } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CareerGuide } from "./career-guide";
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

export function RoadmapOverview({
  initialSlug,
  initialNode,
  level,
  skills,
  page,
}: {
  initialSlug?: string;
  initialNode?: string;
  level?: string;
  skills: boolean;
  page: number;
}) {
  if (!initialSlug && !skills)
    return (
      <>
        <header className={styles.pilotHeader}>
          <h1>Lộ trình nghề nghiệp</h1>
        </header>
        <CareerGuide
          level={level}
          empty={<p>Chưa có lộ trình được xuất bản.</p>}
        />
      </>
    );
  return (
    <CourseMaps
      initialSlug={initialSlug}
      initialNode={initialNode}
      page={page}
    />
  );
}
function CourseMaps({
  initialSlug,
  initialNode,
  page,
}: {
  initialSlug?: string;
  initialNode?: string;
  page: number;
}) {
  const router = useRouter();
  const paths = useQuery({
    queryKey: ["learning-path-public", "list", page],
    queryFn: ({ signal }) =>
      api.get<LearningPathPage>("/learning-paths?page=" + page, { signal }),
  });
  const items = paths.data?.items ?? [];
  const selected = initialSlug || items[0]?.slug;
  const sample = !selected && paths.isSuccess;
  const href = (slug: string) =>
    "/roadmaps?path=" +
    encodeURIComponent(slug) +
    (page ? "&page=" + page : "");
  return (
    <>
      <header className={styles.pilotHeader}>
        <h1>Sơ đồ thực hành</h1>
        <label>
          <span>Chọn lộ trình</span>
          <select
            aria-label="Lộ trình công khai"
            className="input"
            value={
              selected
                ? href(selected)
                : sample
                  ? "/roadmaps?view=skills"
                  : "/roadmaps"
            }
            onChange={({ target }) => router.push(target.value)}
          >
            <option value="/roadmaps">Theo nghề nghiệp</option>
            {items.map((item) => (
              <option key={item.slug} value={href(item.slug)}>
                {item.title}
              </option>
            ))}
            {paths.isSuccess && !items.length && (
              <option value="/roadmaps?view=skills">Sơ đồ kỹ năng mẫu</option>
            )}
          </select>
        </label>
      </header>
      {paths.isError && (
        <ErrorState error={paths.error} retry={() => void paths.refetch()} />
      )}
      {paths.data && (
        <PageNavigation
          {...paths.data}
          onPage={(p) => router.push("/roadmaps?view=skills&page=" + p)}
        />
      )}
      {selected ? (
        <PublishedRoadmap
          key={selected}
          slug={selected}
          initialNode={initialNode}
        />
      ) : sample ? (
        <DemoRoadmap />
      ) : (
        <LoadingState label="Đang tải sơ đồ…" />
      )}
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
