import { Suspense } from "react";
import type { Metadata } from "next";
import { AdminContentReview } from "@/features/admin/admin-content-review";

export const metadata: Metadata = { title: "Rà soát nội dung" };

export default function AdminReviewsPage() {
  return (
    <Suspense fallback={<p role="status">Đang tải hàng đợi…</p>}>
      <AdminContentReview />
    </Suspense>
  );
}
