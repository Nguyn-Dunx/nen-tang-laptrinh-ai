import type { Metadata } from "next";
import { Dashboard } from "@/features/learning/dashboard";

export const metadata: Metadata = { title: "Góc học tập" };
export default function DashboardPage() {
  return <Dashboard />;
}
