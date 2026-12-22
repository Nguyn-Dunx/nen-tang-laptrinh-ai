import type { Metadata } from "next";
import {
  CatalogSearch,
  type SearchType,
} from "@/features/courses/catalog-search";

export const metadata: Metadata = { title: "Tìm kiếm" };

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string | string[];
    type?: string | string[];
    page?: string | string[];
  }>;
}) {
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim() : "";
  const page =
    typeof params.page === "string" && /^\d{1,2}$/.test(params.page)
      ? Number(params.page)
      : 0;
  const type: SearchType | "" =
    params.type === "COURSE" ||
    params.type === "LESSON" ||
    params.type === "EXERCISE"
      ? params.type
      : "";
  return <CatalogSearch query={query} type={type} page={page} />;
}
