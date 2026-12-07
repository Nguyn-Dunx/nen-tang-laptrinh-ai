import { RoadmapDetail } from "@/features/learning/roadmaps";

export default async function RoadmapPage({
  params,
}: {
  params: Promise<{ courseSlug: string }>;
}) {
  const { courseSlug } = await params;
  return <RoadmapDetail key={courseSlug} courseSlug={courseSlug} />;
}
