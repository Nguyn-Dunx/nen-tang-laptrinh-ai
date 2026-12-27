import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import styles from "@/features/playground/web-playground.module.css";
import { PlaygroundStudio } from "@/features/playground/web-playground";

export const metadata: Metadata = { title: "Thử mã Web" };

export default function PlaygroundPage() {
  return (
    <main id="main-content" className={styles.page}>
      <Link href="/practice" className="back-link">
        <ArrowLeft size={16} aria-hidden="true" /> Về khu thực hành
      </Link>
      <div className={styles.heading}>
        <h1>Thử mã Web</h1>
        <p>Sửa HTML, CSS và JavaScript. Nhấn Ctrl + Enter để xem kết quả.</p>
      </div>
      <PlaygroundStudio />
    </main>
  );
}
