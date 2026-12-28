"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { Markdown } from "@/components/markdown";
import { useAuth } from "@/features/auth/use-auth";
import type { components } from "@/lib/api/schema";
import { api, getErrorMessage } from "@/lib/api/client";
import s from "./blog.module.css";
type Draft = components["schemas"]["BlogDraft"];
type Review = components["schemas"]["BlogDecisionRecord"];
const labels = { DRAFT: "Nháp", REVIEW: "Chờ duyệt", PUBLISHED: "Đã xuất bản" };
const blank = {
  slug: "",
  title: "",
  summary: "",
  byline: "",
  category: "",
  tags: "",
  markdown: "",
};
const fields = [
  ["slug", "Đường dẫn", 100],
  ["title", "Tiêu đề", 160],
  ["byline", "Bút danh công khai", 60],
  ["category", "Chuyên mục", 60],
  ["tags", "Thẻ (tối đa 6, cách nhau bằng dấu phẩy)", 200],
  ["summary", "Mô tả SEO", 320],
  ["markdown", "Nội dung Markdown", 40000],
] as const;
export function BlogEditor() {
  const { user, isPending } = useAuth();
  return (
    <main className={"page-container " + s.journal} id="main-content">
      <Link className="text-link" href="/blog">
        ← Blog lập trình
      </Link>
      <h1>Biên tập Blog</h1>
      {isPending ? (
        <p>Đang kiểm tra quyền…</p>
      ) : user && (user.role === "AUTHOR" || user.role === "ADMIN") ? (
        <>
          {!user.emailVerified && (
            <p>
              Hãy{" "}
              <Link className="text-link" href="/verify-email">
                xác minh email
              </Link>{" "}
              trước khi biên tập và duyệt bài.
            </p>
          )}
          <Desk key={user.id} userId={user.id} admin={user.role === "ADMIN"} />
        </>
      ) : (
        <p>
          Cần tài khoản tác giả hoặc quản trị viên.{" "}
          <Link href="/login?returnTo=%2Fblog%2Feditor">Đăng nhập</Link>
        </p>
      )}
    </main>
  );
}
function Desk({ userId, admin }: { userId: number; admin: boolean }) {
  const desk = useQuery({
    queryKey: ["blog-desk", userId],
    queryFn: ({ signal }) => api.get<Draft[]>("/author/blog", { signal }),
  });
  const [draft, setDraft] = useState<Draft | null>(null);
  const [form, setForm] = useState(blank);
  const [reason, setReason] = useState("");
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const history = useQuery({
    queryKey: ["blog-history", userId, draft?.id, draft?.revision],
    queryFn: ({ signal }) =>
      api.get<Review[]>("/author/blog/" + draft?.id + "/history", { signal }),
    enabled: !!draft,
  });
  const editable = !draft || (draft.owned && draft.state !== "REVIEW");
  function select(d: Draft | null, force = false) {
    if (!force && dirty && !window.confirm("Bỏ các thay đổi chưa lưu?")) return;
    setDraft(d);
    setForm(
      d
        ? { slug: d.slug, ...d.article, tags: d.article.tags.join(", ") }
        : blank,
    );
    setDirty(false);
    setReason("");
    setError("");
    setNotice("");
  }
  async function run(action: "save" | "submit" | "approve" | "reject") {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const { slug, tags, ...text } = form;
      const article = {
        ...text,
        tags: Array.from(
          new Set(
            tags
              .split(",")
              .map((t) => t.trim())
              .filter(Boolean),
          ),
        ),
      };
      const version = { revision: draft?.revision };
      const path = "/author/blog";
      const saved =
        action === "save"
          ? draft
            ? await api.put<Draft>(path + "/" + draft.id, {
                article,
                ...version,
              })
            : await api.post<Draft>(path, { slug, article })
          : action === "submit"
            ? await api.post<Draft>(path + "/" + draft?.id + "/submit", version)
            : await api.post<Draft>("/admin/blog/" + draft?.id + "/decision", {
                ...version,
                approve: action === "approve",
                reason: reason.trim(),
              });
      select(saved, true);
      setNotice("Đã cập nhật · " + labels[saved.state]);
      await desk.refetch();
    } catch (e) {
      setError(
        getErrorMessage(
          e,
          "Không cập nhật được bài viết. Kiểm tra nội dung và các thẻ.",
        ),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className={s.desk}>
      <aside>
        <button
          className="button button-primary"
          onClick={() => select(null)}
          disabled={busy}
        >
          + Viết bài mới
        </button>
        {desk.isError && (
          <button onClick={() => void desk.refetch()}>Tải lại danh sách</button>
        )}
        {desk.data?.map((d) => (
          <button
            key={d.id}
            aria-pressed={d.id === draft?.id}
            disabled={busy}
            onClick={() => select(d)}
          >
            <small>
              {labels[d.state]} · {d.article.byline}
            </small>
            {d.article.title}
          </button>
        ))}
      </aside>
      <section>
        {draft && (
          <p className={s.kicker}>
            {labels[draft.state]} · Phiên bản {draft.revision}
          </p>
        )}
        {draft?.reason && <p>Góp ý của quản trị viên · {draft.reason}</p>}
        {editable ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void run("save");
            }}
            className={s.form}
          >
            {fields.map(([name, label, maxLength]) => {
              const props = {
                value: form[name],
                required: true,
                maxLength,
                disabled: busy,
                onChange: (
                  e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
                ) => {
                  setForm({ ...form, [name]: e.target.value });
                  setDirty(true);
                  setNotice("");
                },
              };
              return (
                <label key={name} data-field={name}>
                  {label}
                  {name === "markdown" || name === "summary" ? (
                    <textarea {...props} rows={name === "markdown" ? 14 : 3} />
                  ) : (
                    <input
                      {...props}
                      readOnly={name === "slug" && !!draft}
                      pattern={
                        name === "slug" ? "[a-z0-9]+(-[a-z0-9]+)*" : undefined
                      }
                      placeholder={
                        name === "slug" ? "vi-du-bai-viet" : undefined
                      }
                    />
                  )}
                </label>
              );
            })}
            <details>
              <summary>Xem trước nội dung</summary>
              <Markdown allowImages={false}>{form.markdown}</Markdown>
            </details>
            <div className={s.actions}>
              <button
                className="button button-primary"
                disabled={busy || !dirty}
              >
                Lưu nháp
              </button>
              {draft?.state === "DRAFT" && (
                <button
                  type="button"
                  className="button button-secondary"
                  disabled={busy || dirty}
                  onClick={() => void run("submit")}
                >
                  Gửi duyệt
                </button>
              )}
            </div>
          </form>
        ) : (
          <article>
            <h2>{form.title}</h2>
            <p>
              {form.byline} · {form.category} · {form.tags}
            </p>
            <p>{form.summary}</p>
            <Markdown allowImages={false}>{form.markdown}</Markdown>
          </article>
        )}
        {admin && draft?.state === "REVIEW" && !draft.owned && (
          <div className={s.form}>
            <label>
              Lý do trả bài
              <textarea
                value={reason}
                maxLength={500}
                onChange={(e) => setReason(e.target.value)}
              />
            </label>
            <div className={s.actions}>
              <button
                className="button button-secondary"
                disabled={busy || !reason.trim()}
                onClick={() => void run("reject")}
              >
                Trả bài
              </button>
              <button
                className="button button-primary"
                disabled={busy}
                onClick={() => void run("approve")}
              >
                Duyệt và xuất bản
              </button>
            </div>
          </div>
        )}
        {error && <p role="alert">{error}</p>}
        <p role="status">{notice}</p>
        {draft &&
          history.data?.map((h) => (
            <details key={h.revision}>
              <summary>
                Bản {h.revision} · {h.reason ? "Trả bài" : "Đã duyệt"} ·{" "}
                {h.article.title}
              </summary>
              <p>{h.reason}</p>
              <Markdown allowImages={false}>{h.article.markdown}</Markdown>
              {editable && (
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={() => {
                    if (dirty && !window.confirm("Thay nội dung đang sửa?"))
                      return;
                    setForm({
                      ...h.article,
                      slug: draft.slug,
                      tags: h.article.tags.join(", "),
                    });
                    setDirty(true);
                  }}
                >
                  Dùng lại làm nháp
                </button>
              )}
            </details>
          ))}
      </section>
    </div>
  );
}
