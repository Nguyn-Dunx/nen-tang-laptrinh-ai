"use client";
import Link from "next/link";
import { useState } from "react";
import { Cover } from "./cover";
import { ArrowUpRight, Search } from "lucide-react";
import { useAuth } from "@/features/auth/use-auth";
import type { Entry } from "./posts";
import s from "./blog.module.css";
function Story({ post, lead = false }: { post: Entry; lead?: boolean }) {
  const { slug, article: a, minutes, publishedAt } = post;
  return (
    <Link className={lead ? s.feature : s.story} href={"/blog/" + slug}>
      <Cover post={post} />
      <div>
        <div className={s.stamp}>
          <span>{a.category}</span>
          <time dateTime={publishedAt}>
            {new Date(publishedAt).toLocaleDateString("vi-VN", {
              timeZone: "Asia/Ho_Chi_Minh",
            })}
          </time>{" "}
          · {minutes} phút đọc
        </div>
        <h2>
          {a.title} <ArrowUpRight aria-hidden size={19} />
        </h2>
        {lead && <p>{a.summary}</p>}
        <small>{a.byline}</small>
      </div>
    </Link>
  );
}

export function Journal({ posts }: { posts: Entry[] }) {
  const { user } = useAuth();
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState("");
  const visible = posts.filter(
    ({ article: a }) =>
      (!topic || topic === a.category) &&
      [a.title, a.summary, a.byline, ...a.tags]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <main className={"page-container " + s.journal} id="main-content">
      <header className={s.mast}>
        <div>
          <h1>Blog lập trình</h1>
        </div>
        {(user?.role === "AUTHOR" || user?.role === "ADMIN") && (
          <Link className="button button-primary" href="/blog/editor">
            Biên tập Blog <ArrowUpRight size={18} />
          </Link>
        )}
      </header>
      <div className={s.filters}>
        <div>
          {["", ...new Set(posts.map((p) => p.article.category))].map((t) => (
            <button
              key={t}
              aria-pressed={t === topic}
              onClick={() => setTopic(t)}
            >
              {t || "Tất cả"}
            </button>
          ))}
        </div>
        <label>
          <Search size={18} />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Tìm bài viết"
            placeholder="Tìm bài, tác giả, thẻ…"
          />
        </label>
      </div>
      {visible.length > 0 && visible.length < 3 && (
        <div className={s.matches}>
          {visible.map((post) => (
            <Story key={post.slug} post={post} lead />
          ))}
        </div>
      )}
      {visible.length >= 3 && (
        <>
          <div className={s.spread}>
            <Story lead post={visible[0]} />
            <div className={s.list}>
              {visible.slice(1, 5).map((post) => (
                <Story key={post.slug} post={post} />
              ))}
            </div>
          </div>
          {visible.length > 5 && (
            <div className={s.more}>
              {visible.slice(5).map((post) => (
                <Story key={post.slug} post={post} />
              ))}
            </div>
          )}
        </>
      )}
      {!visible.length && (
        <div className={s.empty} role="status">
          <p>
            {posts.length
              ? "Không có bài phù hợp. Hãy thử từ khóa khác."
              : "Chưa có bài viết được xuất bản."}
          </p>
          {!!posts.length && (
            <button
              className="button button-secondary"
              onClick={() => {
                setTopic("");
                setQuery("");
              }}
            >
              Xóa bộ lọc
            </button>
          )}
        </div>
      )}
    </main>
  );
}
