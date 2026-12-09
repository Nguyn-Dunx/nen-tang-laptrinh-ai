import type { Metadata } from "next";
import { AdminAnalytics } from "@/features/admin/admin-analytics";

export const metadata: Metadata = { title: "Thống kê vận hành" };

export default function AdminAnalyticsPage() {
  return <AdminAnalytics />;
}
