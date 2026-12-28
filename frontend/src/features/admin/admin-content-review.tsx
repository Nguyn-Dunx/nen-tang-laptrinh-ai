"use client";

import {
  ClipboardCheck,
  Download,
  FileJson,
  FileUp,
  Newspaper,
} from "lucide-react";
import { BlogQueue } from "../blog/editor";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
} from "react";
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

const tabs = ["queue", "blog", "package"] as const;
type ReviewTab = (typeof tabs)[number];
function selectReviewTab(next: ReviewTab) {
  const url = new URL(window.location.href);
  if (next !== "queue") url.searchParams.set("tab", next);
  else url.searchParams.delete("tab");
  window.history.replaceState(null, "", url.pathname + url.search + url.hash);
}

export function AdminContentReview() {
  const tab = useSearchParams().get("tab");
  const activeTab: ReviewTab =
    tab === "package" || tab === "blog" ? tab : "queue";
  const queueTabRef = useRef<HTMLButtonElement>(null);
  const blogTabRef = useRef<HTMLButtonElement>(null);
  const packageTabRef = useRef<HTMLButtonElement>(null);
  const [content, setContent] = useState<ReviewContent>();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [sequence, setSequence] = useState(0);

  function handleTabKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (
      event.key !== "ArrowRight" &&
      event.key !== "ArrowLeft" &&
      event.key !== "Home" &&
      event.key !== "End"
    ) {
      return;
    }
    event.preventDefault();
    const refs = [queueTabRef, blogTabRef, packageTabRef];
    const current = refs.findIndex((ref) => ref.current === event.target);
    if (current < 0) return;
    const offset = event.key === "ArrowRight" ? 1 : -1;
    const index =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? tabs.length - 1
          : (current + offset + tabs.length) % tabs.length;
    selectReviewTab(tabs[index]);
    refs[index].current?.focus();
  }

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
      <header className={"admin-page-heading " + styles.reviewHeading}>
        <div>
          <h1>Rà soát nội dung</h1>
          <p>
            Chọn bài học hoặc bài Blog để duyệt, xuất bản hay gửi góp ý cho tác
            giả.
          </p>
        </div>
        <Link
          href="/admin/reviews/assessments"
          className="button button-secondary"
        >
          Duyệt bài tập & quiz
        </Link>
      </header>

      <div
        className={styles.tabBar}
        role="tablist"
        aria-label="Phương thức rà soát nội dung"
        onKeyDown={handleTabKeyDown}
      >
        <button
          ref={queueTabRef}
          id="review-tab-queue"
          type="button"
          role="tab"
          aria-selected={activeTab === "queue"}
          aria-controls="review-panel-queue"
          tabIndex={activeTab === "queue" ? 0 : -1}
          className={styles.tabButton}
          onClick={() => selectReviewTab("queue")}
        >
          <ClipboardCheck size={16} aria-hidden="true" />
          Bài học
        </button>
        <button
          ref={blogTabRef}
          id="review-tab-blog"
          type="button"
          role="tab"
          aria-selected={activeTab === "blog"}
          aria-controls="review-panel-blog"
          tabIndex={activeTab === "blog" ? 0 : -1}
          className={styles.tabButton}
          onClick={() => selectReviewTab("blog")}
        >
          <Newspaper size={16} aria-hidden="true" /> Blog
        </button>
        <button
          ref={packageTabRef}
          id="review-tab-package"
          type="button"
          role="tab"
          aria-selected={activeTab === "package"}
          aria-controls="review-panel-package"
          tabIndex={activeTab === "package" ? 0 : -1}
          className={styles.tabButton}
          onClick={() => selectReviewTab("package")}
        >
          <FileJson size={16} aria-hidden="true" />
          Rà soát gói tệp (.json)
        </button>
      </div>

      <div
        id="review-panel-queue"
        role="tabpanel"
        aria-labelledby="review-tab-queue"
        hidden={activeTab !== "queue"}
        className={styles.tabPanel}
      >
        <ServerReviewQueue />
      </div>

      <div
        id="review-panel-blog"
        role="tabpanel"
        aria-labelledby="review-tab-blog"
        hidden={activeTab !== "blog"}
        className={styles.tabPanel}
      >
        {activeTab === "blog" && <BlogQueue />}
      </div>
      <div
        id="review-panel-package"
        role="tabpanel"
        aria-labelledby="review-tab-package"
        hidden={activeTab !== "package"}
        className={styles.tabPanel}
      >
        <div className="admin-stack">
          <section
            className={`panel ${styles.packageSection}`}
            aria-labelledby="package-review-heading"
          >
            <div className={styles.packageHeader}>
              <h2 id="package-review-heading">Rà soát gói tệp ngoại tuyến</h2>
              <p>
                Mở gói <code>.json</code> tác giả xuất ngoại tuyến (khóa học,
                bài blog hoặc đề xuất bài tập), đọc bản thảo và tải tệp phản
                hồi.
              </p>
            </div>
            <label className={`button button-secondary ${styles.upload}`}>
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
            {notice && (
              <p className="success-message" role="status">
                {notice}
              </p>
            )}
          </section>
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
                <form
                  className="admin-form"
                  key={sequence}
                  onSubmit={saveFeedback}
                >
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
      </div>
    </div>
  );
}
