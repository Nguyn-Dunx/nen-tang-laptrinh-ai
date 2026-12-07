import type { Metadata } from "next";
import { AuthorWorkspace } from "@/features/author/author-workspace";

export const metadata: Metadata = { title: "Bàn biên soạn" };

export default function AuthorPage() {
  return <AuthorWorkspace />;
}
