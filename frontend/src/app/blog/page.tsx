import { list } from "@/features/blog/posts";
import { Journal } from "@/features/blog/journal";
import { SiteFooter } from "@/components/site-footer";
export const metadata = {
  title: "Blog lập trình",
  description: "Những bài viết thực hành về Python, Web và cách học lập trình.",
};
export default async function Page() {
  return (
    <>
      <Journal posts={await list()} />
      <SiteFooter />
    </>
  );
}
