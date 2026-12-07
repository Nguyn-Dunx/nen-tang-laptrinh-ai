import type { Metadata } from "next";
import { AdminContentReview } from "@/features/admin/admin-content-review";

export const metadata: Metadata = { title: "Rà soát nội dung" };

export default function AdminReviewsPage() {
  return <AdminContentReview />;
}
