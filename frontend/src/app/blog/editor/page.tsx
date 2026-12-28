import { BlogEditor } from "@/features/blog/editor";
export const metadata = { title: "Biên tập Blog", robots: { index: false } };
export default function Page() {
  return <BlogEditor />;
}
