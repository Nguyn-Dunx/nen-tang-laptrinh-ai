"use client";

import { Download, FileUp } from "lucide-react";
import Link from "next/link";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { Markdown } from "@/components/markdown";
import {
  contentKinds,
  parseReviewPackage,
  type ReviewContent,
} from "@/features/content/content-review";
import { lessonMarkdownDownload } from "@/features/content/lesson-markdown";
import { downloadText } from "@/lib/download-text";
import { ServerReviewQueue } from "./server-review-queue";
import styles from "./admin-content-review.module.css";

export function AdminContentReview() {
  const [content, setContent] = useState<ReviewContent>();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [sequence, setSequence] = useState(0);

  async function openPackage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      if (file.size > 512_000)
        throw new Error("Gói gửi duyệt vượt quá 512 KB.");
      const next = parseReviewPackage(await file.text());
      setContent(next);
      setSequence((previous) => previous + 1);
      setError("");
      setNotice("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Chưa mở được tệp.");
    }
  }

  function saveFeedback(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!content) return;
    const values = new FormData(event.currentTarget);
    const decision =
      values.get("decision") === "APPROVE" ? "APPROVE" : "REQUEST_CHANGES";
    const comment = String(values.get("comment")).trim();
    if (decision === "REQUEST_CHANGES" && !comment) {
      setError("Thêm nhận xét để tác giả biết phần cần sửa.");
      return;
    }
    downloadText(
      "edusky-phan-hoi-duyet.json",
      JSON.stringify(
        { format: "edusky-content-feedback-v1", decision, comment, content },
        null,
        2,
      ),
      "application/json",
    );
    setError("");
    setNotice("Đã tải phản hồi. Chuyển tệp cho tác giả để tiếp tục.");
  }

  return (
    <div className="admin-stack">
      <header className="admin-page-heading">
        <div>
          <h1>Rà soát nội dung</h1>
          <p>
            Mở gói tác giả gửi, đọc bản thảo và tải phản hồi. Quản lý nội dung
            công khai trong CMS khóa học.
          </p>
        </div>
      </header>
      <ServerReviewQueue />
      <label className={`button button-primary ${styles.upload}`}>
        <FileUp size={17} aria-hidden="true" /> Mở gói gửi duyệt
        <input
          type="file"
          accept=".json,application/json"
          className="sr-only"
          aria-label="Tệp gửi duyệt"
          onChange={openPackage}
        />
      </label>
      {error && (
        <p role="alert" className="error-message">
          {error}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      {content && (
        <div className="admin-grid">
          <article className={`panel ${styles.reviewBody}`}>
            <span className="status-badge">
              {contentKinds[content.kind].label}
            </span>
            <h2>{content.title}</h2>
            {content.reference && (
              <p className="muted">Liên quan đến {content.reference}</p>
            )}
            <Markdown allowImages={false}>{content.bodyMarkdown}</Markdown>
          </article>
          <aside className={`panel ${styles.reviewBody}`}>
            <h2>Phản hồi cho tác giả</h2>
            <form className="admin-form" key={sequence} onSubmit={saveFeedback}>
              <label className="form-field">
                <span>Quyết định rà soát</span>
                <select className="input" name="decision">
                  <option value="REQUEST_CHANGES">Yêu cầu chỉnh sửa</option>
                  <option value="APPROVE">Đồng ý nội dung</option>
                </select>
              </label>
              <label className="form-field">
                <span>Nhận xét</span>
                <textarea
                  className="textarea"
                  name="comment"
                  maxLength={2500}
                  rows={4}
                />
              </label>
              <button className="button button-primary" type="submit">
                Tải phản hồi
              </button>
            </form>
            {content.kind === "LESSON" && (
              <div className={styles.connections}>
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => {
                    const file = lessonMarkdownDownload(content);
                    downloadText(
                      file.name,
                      file.text,
                      "text/markdown;charset=utf-8",
                    );
                  }}
                >
                  <Download size={16} aria-hidden="true" /> Tải Markdown
                </button>
                <Link className="text-link" href="/admin/courses">
                  Mở CMS khóa học
                </Link>
              </div>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
