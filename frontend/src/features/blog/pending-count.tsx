import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/use-auth";
import { api } from "@/lib/api/client";

export function PendingBlogCount() {
  const { user } = useAuth();
  const { data } = useQuery({
    queryKey: ["pending-blog", user?.id],
    queryFn: ({ signal }) =>
      api.get<number>("/admin/blog/pending-count", { signal }),
    enabled: user?.role === "ADMIN",
    refetchInterval: 60000,
    refetchOnWindowFocus: "always",
  });
  return data ? (
    <Link href="/admin/reviews?tab=blog">
      <span
        className="blog-count"
        title="Tất cả bài Blog chờ duyệt, gồm cả bài của bạn"
      >
        Blog · {data}
        <span className="sr-only"> bài chờ duyệt</span>
      </span>
    </Link>
  ) : null;
}
