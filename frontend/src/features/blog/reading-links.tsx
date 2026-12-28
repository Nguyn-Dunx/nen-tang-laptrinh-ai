"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { api } from "@/lib/api/client";
import type { Entry } from "./posts";

export function ReadingLinks({ href }: { href: string }) {
  const posts = useQuery({
    queryKey: ["published-blog"],
    queryFn: ({ signal }) => api.get<Entry[]>("/blog", { signal }),
    staleTime: 120000,
    retry: false,
  });
  const links = posts.data
    ?.filter((post) => post.lessonLinks?.includes(href))
    .slice(0, 3);
  if (!links?.length) return null;
  return (
    <aside
      aria-label="Bài viết liên quan"
      style={{ marginBlock: 16, display: "grid", gap: 8 }}
    >
      <strong>Đọc thêm trên Blog</strong>
      {links.map((post) => (
        <Link className="text-link" key={post.slug} href={"/blog/" + post.slug}>
          {post.article.title}
        </Link>
      ))}
    </aside>
  );
}
