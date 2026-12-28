"use client";
import { useEffect, useState } from "react";

// Collect rendered Markdown headings so code fences and inline formatting stay intact.
export function ReadingNav() {
  const [links, setLinks] = useState<{ title: string; id: string }[]>([]);
  const [active, setActive] = useState("");
  useEffect(() => {
    const headings = Array.from(
      document.querySelectorAll<HTMLElement>(
        "#blog-article .markdown :is(h2,h3)",
      ),
    );
    const items = headings.map((el, i) => {
      el.id = "muc-" + (i + 1);
      return { id: el.id, title: el.textContent ?? "" };
    });
    const target = headings.find((h) => "#" + h.id === window.location.hash);
    target?.scrollIntoView();
    function update() {
      const last =
        window.scrollY + window.innerHeight >=
        document.documentElement.scrollHeight - 2;
      const current = last
        ? (headings.find(
            (h) =>
              "#" + h.id === window.location.hash &&
              h.getBoundingClientRect().top >= 0,
          ) ?? (window.scrollY > 0 ? headings.at(-1) : headings[0]))
        : headings.findLast((h) => h.getBoundingClientRect().top <= 140);
      setActive(current?.id ?? items[0]?.id ?? "");
    }
    const frame = requestAnimationFrame(() => {
      setLinks(items);
      update();
    });
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("hashchange", update);
    window.addEventListener("resize", update);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", update);
      window.removeEventListener("hashchange", update);
      window.removeEventListener("resize", update);
    };
  }, []);
  if (links.length < 2) return null;
  return (
    <nav aria-label="Mục lục bài viết">
      <h2>Trong bài viết</h2>
      {links.map((item) => (
        <a
          key={item.id}
          href={"#" + item.id}
          aria-current={active === item.id ? "location" : undefined}
        >
          {item.title}
        </a>
      ))}
    </nav>
  );
}
