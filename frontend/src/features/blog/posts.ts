import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import type { components } from "@/lib/api/schema";
export type Entry = components["schemas"]["BlogEntry"];
async function load<T>(path: string): Promise<T> {
  const base = (process.env.BACKEND_URL || "http://127.0.0.1:8080").replace(
    /\/$/,
    "",
  );
  const res = await fetch(base + "/api/v1/blog" + path, {
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (res.status === 404) notFound();
  if (!res.ok) throw new Error("Không tải được bài viết.");
  return res.json();
}
export const list = cache(() => load<Entry[]>(""));
export const read = cache((slug: string) => {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) notFound();
  return load<Entry>("/" + slug);
});
