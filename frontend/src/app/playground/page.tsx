import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { WebPlayground } from "@/features/playground/web-playground";

export const metadata: Metadata = { title: "Thử mã Web" };

export default function PlaygroundPage() {
  return (
    <main id="main-content" className="page-container practice-page">
      <Link href="/practice" className="back-link">
        <ArrowLeft size={16} aria-hidden="true" /> Về khu thực hành
      </Link>
      <div className="practice-heading">
        <h1>Thử mã Web</h1>
        <p>
          Viết HTML, CSS và JavaScript rồi chạy thử để xem kết quả trong trình
          duyệt.
        </p>
      </div>
      <WebPlayground />
    </main>
  );
}
