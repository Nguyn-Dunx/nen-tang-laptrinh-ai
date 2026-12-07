import type { Metadata } from "next";
import { RoadmapEditor } from "@/features/roadmaps/roadmap-editor";

export const metadata: Metadata = { title: "Trình dựng lộ trình" };

export default function AdminRoadmapsPage() {
  return <RoadmapEditor />;
}
