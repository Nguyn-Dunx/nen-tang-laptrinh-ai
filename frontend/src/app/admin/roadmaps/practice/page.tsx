import type { Metadata } from "next";
import { RoadmapEditor } from "@/features/roadmaps/roadmap-editor";

export const metadata: Metadata = { title: "Sơ đồ thực hành" };

export default function AdminRoadmapsPage() {
  return <RoadmapEditor />;
}
