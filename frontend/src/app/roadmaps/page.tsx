import type { Metadata } from "next";
import { Roadmaps } from "@/features/learning/roadmaps";

export const metadata: Metadata = { title: "Lộ trình học" };
export default function RoadmapsPage() {
  return <Roadmaps />;
}
