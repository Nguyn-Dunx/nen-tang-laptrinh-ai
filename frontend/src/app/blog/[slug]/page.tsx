import { read, list } from "@/features/blog/posts";
import { Markdown } from "@/components/markdown";
import { SiteFooter } from "@/components/site-footer";
import Link from "next/link";
import { ReadingNav } from "@/features/blog/reading-nav";
import s from "@/features/blog/blog.module.css";
type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props) {
  const { article: a, publishedAt } = await read((await params).slug);
  return {
    title: a.title,
    description: a.summary,
    keywords: a.tags,
    authors: [{ name: a.byline }],
    openGraph: {
      type: "article",
      publishedTime: publishedAt,
      title: a.title,
      description: a.summary,
      tags: a.tags,
    },
  };
}
export default async function Page({ params }: Props) {
  const { slug } = await params;
  const [{ article: a, minutes, publishedAt }, posts] = await Promise.all([
    read(slug),
    list(),
  ]);
  const related = posts
    .filter(
      (p) =>
        p.slug !== slug &&
        (p.article.category === a.category ||
          p.article.tags.some((t) => a.tags.includes(t))),
    )
    .slice(0, 3);
  return (
    <>
      <main className={s.reader} id="main-content">
        <Link className="text-link" href="/blog">
          ← Blog lập trình
        </Link>
        <div className={s.columns}>
          <article id="blog-article">
            <header>
              <p className={s.kicker}>
                {a.category} / {minutes} phút đọc
              </p>
              <h1>{a.title}</h1>
              <p className={s.lead}>{a.summary}</p>
              <p>
                {a.byline} ·{" "}
                <time dateTime={publishedAt}>
                  {new Date(publishedAt).toLocaleDateString("vi-VN", {
                    timeZone: "Asia/Ho_Chi_Minh",
                  })}
                </time>
              </p>
            </header>
            <Markdown allowImages={false}>{a.markdown}</Markdown>
            <p className={s.kicker}>
              {a.tags.map((tag) => "#" + tag).join("  ")}
            </p>
          </article>
          <aside>
            <ReadingNav key={slug} />
            {related.length > 0 && (
              <section>
                <h2>Đọc tiếp</h2>
                {related.map((p) => (
                  <Link key={p.slug} href={"/blog/" + p.slug}>
                    {p.article.title} →
                  </Link>
                ))}
              </section>
            )}
          </aside>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
