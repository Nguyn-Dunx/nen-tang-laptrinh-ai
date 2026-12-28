"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="page-container" id="main-content">
      <h1>Chưa tải được Blog</h1>
      <button className="button button-primary" onClick={reset}>
        Thử lại
      </button>
    </main>
  );
}
