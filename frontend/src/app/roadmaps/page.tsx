import type { Metadata } from "next";
import { Roadmaps } from "@/features/learning/roadmaps";

export const metadata: Metadata = { title: "Lộ trình học" };
export default async function RoadmapsPage({
  searchParams,
}: {
  searchParams: Promise<{
    path?: string;
    node?: string;
    level?: string;
    view?: string;
    page?: string;
  }>;
}) {
  const { path, node, level, view, page } = await searchParams;
  return (
    <Roadmaps
      level={typeof level === "string" ? level : undefined}
      skills={view === "skills"}
      pathPage={
        typeof page === "string" && /^\d{1,4}$/.test(page) ? Number(page) : 0
      }
      path={
        typeof path === "string" && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(path)
          ? path
          : undefined
      }
      node={typeof node === "string" ? node : undefined}
    />
  );
}
