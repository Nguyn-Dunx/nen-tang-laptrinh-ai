"use client";

import { PendingBlogCount } from "../blog/pending-count";
import Link from "next/link";
import {
  BarChart3,
  BookOpen,
  ClipboardCheck,
  LockKeyhole,
  NotebookPen,
  Route,
  ShieldCheck,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { getErrorMessage } from "@/lib/api/client";
import { useAuth } from "@/features/auth/use-auth";
import { isInArea, roleWorkspaces } from "@/features/auth/role-workspace";
import { ErrorReference } from "@/components/error-reference";
import { Markdown } from "@/components/markdown";
import {
  LESSON_MARKDOWN_LIMIT,
  type LessonText,
} from "@/features/content/lesson-markdown";
import { MarkdownFilePicker } from "@/features/content/markdown-file-picker";

export function AdminShell({ children }: { children: ReactNode }) {
  const { user, isPending, error } = useAuth();
  const pathname = usePathname();

  if (isPending) {
    return (
      <div className="admin-page">
        <p role="status">Đang kiểm tra quyền truy cập…</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="admin-page">
        <section className="panel admin-access">
          <LockKeyhole aria-hidden="true" size={28} />
          <h1>Đăng nhập để quản trị nội dung</h1>
          <p>
            Phiên quản trị viên cho phép biên tập khóa học và xuất bản bài học.
          </p>
          <AdminError error={error} />
          <Link
            className="button button-primary"
            href={`/login?returnTo=${encodeURIComponent(pathname)}`}
          >
            Đăng nhập
          </Link>
        </section>
      </div>
    );
  }

  if (user.role !== "ADMIN") {
    return (
      <div className="admin-page">
        <section className="panel admin-access">
          <ShieldCheck aria-hidden="true" size={28} />
          <h1>Trang dành cho quản trị viên</h1>
          <p>Tài khoản hiện tại chưa có quyền quản trị nội dung.</p>
          <Link
            className="button button-primary"
            href={roleWorkspaces[user.role].home}
          >
            {roleWorkspaces[user.role].title}
          </Link>
        </section>
      </div>
    );
  }

  return (
    <div className="admin-page">
      <div className="admin-shell">
        <nav className="admin-breadcrumb" aria-label="Điều hướng quản trị">
          <Link
            href="/admin/courses"
            aria-current={
              isInArea(pathname, "/admin/courses") ? "page" : undefined
            }
          >
            <BookOpen size={16} aria-hidden="true" /> Khóa học
          </Link>
          <Link
            href="/admin/roadmaps"
            aria-current={pathname === "/admin/roadmaps" ? "page" : undefined}
          >
            <Route size={16} aria-hidden="true" /> Lộ trình
          </Link>
          <Link
            href="/admin/reviews"
            aria-current={
              isInArea(pathname, "/admin/reviews") ? "page" : undefined
            }
          >
            <ClipboardCheck size={16} aria-hidden="true" /> Rà soát nội dung
          </Link>
          <PendingBlogCount />
          <Link
            href="/admin/users"
            aria-current={
              isInArea(pathname, "/admin/users") ? "page" : undefined
            }
          >
            <Users size={16} aria-hidden="true" /> Người dùng
          </Link>
          <Link
            href="/admin/settings"
            aria-current={
              isInArea(pathname, "/admin/settings") ? "page" : undefined
            }
          >
            <SlidersHorizontal size={16} aria-hidden="true" /> Cấu hình
          </Link>
          <Link
            href="/admin/analytics"
            aria-current={
              isInArea(pathname, "/admin/analytics") ? "page" : undefined
            }
          >
            <BarChart3 size={16} aria-hidden="true" /> Thống kê
          </Link>
          <Link href="/author">
            <NotebookPen size={16} aria-hidden="true" /> Bàn biên soạn
          </Link>
        </nav>
        {children}
      </div>
    </div>
  );
}

export function AdminError({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <div className="error-message" role="alert">
      {getErrorMessage(error, "Chưa thể lưu nội dung. Vui lòng thử lại.")}
      <ErrorReference error={error} />
    </div>
  );
}

export function PublicationBadge({
  publishedAt,
}: {
  publishedAt: string | null;
}) {
  return (
    <span
      className={`status-badge ${publishedAt ? "status-published" : "status-draft"}`}
    >
      {publishedAt ? "Đã xuất bản" : "Bản nháp"}
    </span>
  );
}

export function SlugField() {
  return (
    <label className="form-field">
      <span>Đường dẫn</span>
      <input
        className="input"
        name="slug"
        required
        maxLength={100}
        pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
        placeholder="python-co-ban"
        autoCapitalize="none"
        spellCheck={false}
      />
      <small>
        Dùng chữ thường không dấu, số và dấu gạch nối. Đường dẫn được cố định
        sau khi tạo.
      </small>
    </label>
  );
}

export function TitleField({ title = "" }: { title?: string }) {
  return (
    <label className="form-field">
      <span>Tiêu đề</span>
      <input
        className="input"
        name="title"
        defaultValue={title}
        required
        maxLength={200}
      />
    </label>
  );
}

export function MarkdownField({ markdown = "" }: { markdown?: string }) {
  const fieldId = useId();
  const field = useRef<HTMLTextAreaElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [replacement, setReplacement] = useState<LessonText | null>(null);

  useEffect(() => {
    const form = field.current?.form;
    const reset = () => {
      setPreview(null);
      setReplacement(null);
    };
    form?.addEventListener("reset", reset);
    return () => form?.removeEventListener("reset", reset);
  }, []);

  function importLesson(lesson: LessonText) {
    const editor = field.current;
    if (!editor) return;
    editor.value = lesson.bodyMarkdown;
    const title = editor.form?.elements.namedItem("title");
    if (title instanceof HTMLInputElement && !title.value.trim())
      title.value = lesson.title;
    setPreview((visible) => (visible === null ? null : lesson.bodyMarkdown));
    setReplacement(null);
    editor.focus({ preventScroll: true });
  }

  return (
    <div className="form-field">
      <label htmlFor={fieldId}>Nội dung Markdown</label>
      <textarea
        id={fieldId}
        ref={field}
        className="textarea admin-markdown"
        name="bodyMarkdown"
        defaultValue={markdown}
        required
        maxLength={LESSON_MARKDOWN_LIMIT}
        rows={16}
        spellCheck={false}
        onChange={(event) => {
          if (preview !== null) setPreview(event.target.value);
        }}
        placeholder={
          "# Mục tiêu bài học\n\nGiải thích khái niệm và thêm ví dụ để học viên thực hành."
        }
      />
      <small>
        Hỗ trợ tiêu đề, danh sách, liên kết và khối mã. Tối đa 50.000 ký tự.
      </small>
      <div className="admin-markdown-actions">
        <MarkdownFilePicker
          onImport={(lesson) => {
            if (field.current?.value.trim()) setReplacement(lesson);
            else importLesson(lesson);
          }}
        />
        <button
          type="button"
          className="button button-secondary"
          aria-expanded={preview !== null}
          aria-controls={`${fieldId}-preview`}
          onClick={() =>
            setPreview(preview === null ? (field.current?.value ?? "") : null)
          }
        >
          {preview === null ? "Xem trước Markdown" : "Ẩn xem trước"}
        </button>
      </div>
      {replacement && (
        <div className="notice admin-markdown-replace">
          <p>Thay nội dung đang soạn bằng nội dung từ tệp Markdown?</p>
          <button
            type="button"
            className="button button-secondary"
            onClick={() => setReplacement(null)}
          >
            Giữ nội dung
          </button>
          <button
            type="button"
            className="button button-primary"
            onClick={() => importLesson(replacement)}
          >
            Thay nội dung
          </button>
        </div>
      )}
      <section
        id={`${fieldId}-preview`}
        className="admin-markdown-preview"
        aria-label="Xem trước nội dung bài học"
        hidden={preview === null}
      >
        {preview?.trim() ? (
          <Markdown allowImages={false}>{preview}</Markdown>
        ) : (
          <p className="muted">Nhập nội dung Markdown để xem trước.</p>
        )}
      </section>
    </div>
  );
}

export function formValue(form: HTMLFormElement, field: string) {
  return String(new FormData(form).get(field) ?? "");
}
