import { ArrowLeft, ShieldCheck } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import "./auth-security.css";

export function SecurityLayout({
  title,
  description,
  icon,
  children,
}: {
  title: string;
  description: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <main id="main-content" className="security-page page-container">
      <Link className="back-link" href="/login">
        <ArrowLeft size={16} /> Về đăng nhập
      </Link>
      <div className="security-layout">
        <section className="security-card" aria-labelledby="security-title">
          <span className="security-icon" aria-hidden="true">
            {icon}
          </span>
          <h1 id="security-title">{title}</h1>
          <p className="security-description">{description}</p>
          {children}
        </section>
        <aside className="security-guidance">
          <ShieldCheck size={27} aria-hidden="true" />
          <h2>Giữ hành trình học của bạn an toàn</h2>
          <p>
            Chỉ mở liên kết từ email bạn vừa yêu cầu. Mỗi liên kết được sử dụng
            một lần.
          </p>
          <p>
            Nếu liên kết đã hết hạn, bạn có thể yêu cầu email mới ngay tại đây.
          </p>
          <Link className="text-link" href="/courses">
            Khám phá khóa học
          </Link>
        </aside>
      </div>
    </main>
  );
}
