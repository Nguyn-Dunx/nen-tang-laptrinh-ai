import { ArrowUp } from "lucide-react";
import { SkyMark } from "./sky-mark";
import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="page-container footer-inner">
        <div>
          <Link href="/" className="brand">
            <SkyMark />
            <span>
              Edu<span className="sky-word">Sky</span>
            </span>
          </Link>
          <p>Hiểu từng bước. Tự viết từng dòng.</p>
        </div>
        <nav aria-label="Điều hướng cuối trang">
          <Link href="/courses">Thư viện khóa học</Link>
          <Link href="/blog">Blog lập trình</Link>
          <Link href="/roadmaps">Bản đồ lộ trình</Link>
          <Link href="/practice">Luyện tập lập trình</Link>
          <Link href="/playground">Playground Web</Link>
        </nav>
        <Link className="sky-top" href="#main-content">
          Về đầu trang <ArrowUp size={16} aria-hidden />
        </Link>
      </div>
    </footer>
  );
}
