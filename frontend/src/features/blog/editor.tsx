"use client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { Markdown } from "@/components/markdown";
import { useAuth } from "@/features/auth/use-auth";
import type { components } from "@/lib/api/schema";
import { api, getErrorMessage } from "@/lib/api/client";
import s from "./blog.module.css";
type Draft = components["schemas"]["BlogDraft"];
type Review = components["schemas"]["BlogDecisionRecord"];
const labels = {
  RETURNED: "Bị trả lại",
  DRAFT: "Nháp",
  REVIEW: "Chờ duyệt",
  PUBLISHED: "Đã xuất bản",
};
function status(d: Draft) {
  return d.state === "DRAFT" && d.reason ? "RETURNED" : d.state;
}
function timestamp(value: string) {
  return (
    <time dateTime={value}>
      {new Date(value).toLocaleString("vi-VN", {
        dateStyle: "short",
        timeStyle: "short",
      })}
    </time>
  );
}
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
      <div className={s.mast}>
        <h1>Biên tập Blog</h1>
        {user?.role === "ADMIN" && (
          <Link
            href="/admin/reviews?tab=blog"
            className="button button-secondary"
          >
            Hàng đợi Blog
          </Link>
        )}
      </div>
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
          <Desk
            key={user.id}
            userId={user.id}
            verified={user.emailVerified}
            admin={user.role === "ADMIN"}
          />
        </>
      ) : (
        <p>
          Cần tài khoản tác giả hoặc quản trị viên.{" "}
          {user ? (
            <Link className="text-link" href="/blog">
              Đọc Blog
            </Link>
          ) : (
            <Link href="/login?returnTo=%2Fblog%2Feditor">Đăng nhập</Link>
          )}
        </p>
      )}
    </main>
  );
}
export function BlogQueue() {
  const { user } = useAuth();
  if (user?.role !== "ADMIN") return null;
  return (
    <Desk
      key={user.id}
      userId={user.id}
      admin
      verified={user.emailVerified}
      queue
    />
  );
}
function Desk({
  userId,
  admin,
  verified,
  queue = false,
}: {
  userId: number;
  admin: boolean;
  verified: boolean;
  queue?: boolean;
}) {
  const client = useQueryClient();
  const [filter, setFilter] = useState(queue ? "REVIEW" : "ALL");
  const [search, setSearch] = useState("");

  const desk = useQuery({
    queryKey: ["blog-desk", userId],
    refetchOnMount: "always",
    refetchOnWindowFocus: "always",
    refetchInterval: queue ? 60000 : false,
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
  const editable =
    !queue && (!draft || (draft.owned && draft.state !== "REVIEW"));
  const visible = desk.data?.filter(
    (d) =>
      (filter === "ALL" || status(d) === filter) &&
      [d.article.title, d.article.byline, d.slug].some((t) =>
        t
          .toLocaleLowerCase("vi")
          .includes(search.trim().toLocaleLowerCase("vi")),
      ),
  );
  const latest = draft && desk.data?.find((d) => d.id === draft.id);
  const stale = latest && draft && latest.revision > draft.revision;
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
    if (busy || stale) return;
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
                reason: action === "reject" ? reason.trim() : "",
              });
      select(saved, true);
      setNotice("Đã cập nhật · " + labels[status(saved)]);
      if (!queue && filter !== "ALL") setFilter(status(saved));
      if (action === "approve")
        void client.invalidateQueries({ queryKey: ["published-blog"] });
      await Promise.all([
        client.invalidateQueries({ queryKey: ["pending-blog"] }),
        client.invalidateQueries({ queryKey: ["blog-desk", userId] }),
      ]);
    } catch (e) {
      void desk.refetch();
      if (admin) void client.invalidateQueries({ queryKey: ["pending-blog"] });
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
    <div className={s.desk} aria-busy={busy}>
      <aside aria-label="Danh sách bài Blog">
        {queue ? (
          <h2>Hàng đợi Blog</h2>
        ) : (
          <button
            className="button button-primary"
            onClick={() => select(null)}
            disabled={busy}
          >
            + Viết bài mới
          </button>
        )}
        <label>
          Trạng thái bài viết
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="ALL">Tất cả ({desk.data?.length ?? 0})</option>
            {Object.entries(labels).map(([key, label]) => (
              <option key={key} value={key}>
                {label} (
                {desk.data?.filter((d) => status(d) === key).length ?? 0})
              </option>
            ))}
          </select>
        </label>
        <input
          type="search"
          aria-label="Tìm bài Blog"
          placeholder="Tìm tiêu đề, bút danh, slug"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {desk.isPending && <p role="status">Đang tải bài viết…</p>}
        {!desk.isError && visible?.length === 0 && (
          <p role="status">
            {!search && filter === "REVIEW"
              ? "Không có bài chờ duyệt."
              : "Không có bài phù hợp."}
          </p>
        )}
        {desk.isError && (
          <p role="alert">
            Không tải được danh sách bài.{" "}
            <button
              className="button button-secondary"
              onClick={() => void desk.refetch()}
            >
              Tải lại
            </button>
          </p>
        )}
        {visible?.map((d) => (
          <button
            key={d.id}
            aria-pressed={d.id === draft?.id}
            disabled={busy}
            onClick={() => select(d)}
          >
            <small>
              {labels[status(d)]} · {d.article.byline}
              {d.owned && " · Của bạn"}
            </small>
            {d.article.title}
          </button>
        ))}
      </aside>
      <section>
        {queue && !draft ? (
          <>
            <h2>Chi tiết bài viết</h2>
            <p>Chọn một bài để đọc nội dung và xem lịch sử duyệt.</p>
            <Link className="text-link" href="/blog/editor">
              Mở Biên tập Blog
            </Link>
          </>
        ) : (
          <>
            {draft && (
              <p className={s.kicker}>
                {labels[status(draft)]} · Phiên bản {draft.revision}
              </p>
            )}
            {stale && (
              <p role="alert">
                Đã có phiên bản mới.{" "}
                <button
                  className="button button-secondary"
                  disabled={busy}
                  onClick={() => select(latest)}
                >
                  Mở bản mới
                </button>
              </p>
            )}
            {draft?.state === "REVIEW" && (
              <p className={s.reviewNote}>
                {draft.submittedAt && (
                  <>Gửi duyệt lúc {timestamp(draft.submittedAt)}. </>
                )}
                {draft.owned
                  ? admin
                    ? "Bạn là tác giả bài viết này. Cần một quản trị viên khác phê duyệt."
                    : "Bài viết đang chờ quản trị viên phê duyệt."
                  : "Đọc toàn bộ nội dung trước khi quyết định."}
                {!verified && queue && (
                  <Link href="/verify-email">
                    {" "}
                    Xác minh email để duyệt bài.
                  </Link>
                )}
              </p>
            )}
            {draft?.state === "PUBLISHED" && (
              <Link className="text-link" href={"/blog/" + draft.slug}>
                Xem bài đã xuất bản
              </Link>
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
                      e: React.ChangeEvent<
                        HTMLInputElement | HTMLTextAreaElement
                      >,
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
                        <textarea
                          {...props}
                          rows={name === "markdown" ? 14 : 3}
                        />
                      ) : (
                        <input
                          {...props}
                          readOnly={name === "slug" && !!draft}
                          pattern={
                            name === "slug"
                              ? "[a-z0-9]+(-[a-z0-9]+)*"
                              : undefined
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
                    disabled={busy || !dirty || Boolean(stale)}
                  >
                    Lưu nháp
                  </button>
                  {draft?.state === "DRAFT" && (
                    <button
                      type="button"
                      className="button button-secondary"
                      disabled={busy || dirty || Boolean(stale)}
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
            {admin && draft?.state === "REVIEW" && !draft.owned && !stale && (
              <div className={s.form}>
                <label>
                  Lý do trả bài
                  <textarea
                    value={reason}
                    disabled={busy}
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
            {draft && <h3 className={s.historyTitle}>Lịch sử duyệt</h3>}
            {draft && history.isPending && (
              <p role="status">Đang tải lịch sử…</p>
            )}
            {draft && history.isError && (
              <button
                className="button button-secondary"
                onClick={() => void history.refetch()}
              >
                Tải lại lịch sử
              </button>
            )}
            {draft && history.data?.length === 0 && (
              <p>Chưa có quyết định duyệt.</p>
            )}
            {draft &&
              history.data?.map((h) => (
                <details key={h.revision}>
                  <summary>
                    Bản {h.revision} · {h.reason ? "Trả bài" : "Đã duyệt"} ·{" "}
                    {h.article.title}
                    <small>
                      {h.submittedAt && (
                        <>Gửi duyệt {timestamp(h.submittedAt)} · </>
                      )}
                      {h.reviewerId
                        ? "Quản trị viên #" + h.reviewerId
                        : "Quản trị viên"}{" "}
                      {h.reason ? "trả bài" : "xuất bản"} lúc{" "}
                      {timestamp(h.reviewedAt)}
                    </small>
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
          </>
        )}
      </section>
    </div>
  );
}
