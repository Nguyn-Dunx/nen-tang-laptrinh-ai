import { useEffect, useRef, useState } from "react";
import { Archive, ArchiveRestore, Ellipsis, Trash2, X } from "lucide-react";
import { api, ApiError } from "@/lib/api/client";
import { CourseArt } from "@/features/courses/course-art";
import type { Draft } from "./studio-model";
import s from "./studio.module.css";

const filters = [
  "Tất cả",
  "Đã xuất bản",
  "Đang chỉnh sửa",
  "Nháp",
  "Đã lưu trữ",
];
function state(d: Draft) {
  return d.archived ? 4 : d.live === d.revision ? 1 : d.live ? 2 : 3;
}

type Props = {
  drafts: Draft[];
  current: Draft;
  dirty: boolean;
  choose: (d: Draft) => void;
  onChange: (item: Draft, updated: Draft | null) => Promise<void>;
};
export function CareerLibrary({
  drafts,
  current,
  dirty,
  choose,
  onChange,
}: Props) {
  const [filter, setFilter] = useState(0);
  const [search, find] = useState("");
  const [target, select] = useState<Draft | null>(null);
  const visible = drafts.filter(
    (d) =>
      (filter === 0 || state(d) === filter) &&
      (d.document.name + " " + d.slug)
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
  );
  return (
    <aside className={s.library}>
      <h2>Danh sách ({drafts.length})</h2>
      <input
        type="search"
        aria-label="Tìm lộ trình"
        placeholder="Tìm lộ trình…"
        value={search}
        onChange={(e) => find(e.target.value)}
      />
      <select
        aria-label="Lọc trạng thái"
        className={s.libraryFilter}
        value={filter}
        onChange={(e) => setFilter(Number(e.target.value))}
      >
        {filters.map((name, i) => (
          <option key={name} value={i}>
            {name} (
            {i === 0
              ? drafts.length
              : drafts.filter((d) => state(d) === i).length}
            )
          </option>
        ))}
      </select>
      <div>
        {visible.map((d) => {
          const selected = current.revision > 0 && d.slug === current.slug;
          return (
            <section className={s.listRow} key={d.slug} data-current={selected}>
              <button aria-pressed={selected} onClick={() => choose(d)}>
                <CourseArt course={{ slug: d.document.cover, title: "" }} />
                <span>
                  {d.document.name}
                  <small>
                    {filters[state(d)]} · v{d.revision}
                  </small>
                </span>
              </button>
              <button
                className={s.more}
                aria-label={"Thao tác với " + d.document.name}
                aria-haspopup="dialog"
                title={
                  dirty
                    ? "Lưu nháp trước khi quản lý lộ trình"
                    : "Quản lý lộ trình"
                }
                disabled={dirty}
                onClick={() => select(d)}
              >
                <Ellipsis size={18} />
              </button>
            </section>
          );
        })}
        {!visible.length && <p>Không có lộ trình phù hợp.</p>}
      </div>
      {target && (
        <Manage
          item={target}
          close={() => select(null)}
          changed={async (next) => {
            await onChange(target, next);
            setFilter(0);
            select(null);
          }}
        />
      )}
    </aside>
  );
}
function Manage({
  item,
  close,
  changed,
}: {
  item: Draft;
  close: () => void;
  changed: (next: Draft | null) => Promise<void>;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<"options" | "purge">("options");
  const [confirmation, type] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, report] = useState("");
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  async function submit() {
    if (busy) return;
    const path = "/admin/careers/" + item.slug;
    setBusy(true);
    report("");
    try {
      if (mode === "purge") {
        if (confirmation !== item.slug) return;
        await api.post(path + "/purge", {
          revision: item.revision,
          confirmation,
        });
        await changed(null);
      } else {
        const result = await api.post<Draft>(path + "/actions", {
          revision: item.revision,
          action: item.archived ? "UNARCHIVE" : "ARCHIVE",
        });
        await changed(result);
      }
    } catch (e) {
      report(
        e instanceof ApiError && e.code === "CAREER_IN_USE"
          ? "Không thể xóa vì có dữ liệu học tập liên quan. Hãy giữ lộ trình trong mục Đã lưu trữ."
          : e instanceof ApiError && (e.status === 409 || e.status === 404)
            ? "Dữ liệu đã thay đổi. Tải lại trang để xem phiên bản mới nhất."
            : "Chưa xác nhận được kết quả. Tải lại trang trước khi thử lại.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={ref}
      className={s.manage}
      aria-labelledby="manage-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <header>
        <div>
          <h2 id="manage-title">{item.document.name}</h2>
          <small>
            {item.slug} · {filters[state(item)]} · v{item.revision}
          </small>
        </div>
        <button disabled={busy} onClick={close} aria-label="Đóng">
          <X size={18} />
        </button>
      </header>
      {mode === "purge" ? (
        <>
          <p>
            <strong>
              Xóa vĩnh viễn lộ trình và toàn bộ lịch sử phiên bản?
            </strong>{" "}
            Không thể hoàn tác. Các khóa học và bài tập vẫn được giữ. Hệ thống
            sẽ chặn nếu phát hiện dữ liệu học tập liên quan.
          </p>
          <label>
            Nhập <strong>{item.slug}</strong> để xác nhận
            <input
              autoComplete="off"
              value={confirmation}
              onChange={(e) => type(e.target.value)}
              disabled={busy}
            />
          </label>
          <button
            className={s.danger}
            disabled={busy || confirmation !== item.slug}
            onClick={submit}
          >
            <Trash2 size={16} />
            Xác nhận xóa vĩnh viễn
          </button>
        </>
      ) : item.archived ? (
        <>
          <p>
            Khôi phục để chỉnh sửa. Học viên chỉ thấy lộ trình sau khi bạn xuất
            bản.
          </p>
          <button className={s.primary} disabled={busy} onClick={submit}>
            <ArchiveRestore size={17} />
            Khôi phục thành bản nháp
          </button>
          <button
            className={s.danger}
            disabled={busy}
            onClick={() => {
              report("");
              setMode("purge");
            }}
          >
            <Trash2 size={16} />
            Xóa vĩnh viễn
          </button>
        </>
      ) : (
        <>
          <p>
            Lưu trữ sẽ ẩn lộ trình khỏi danh sách của học viên. Lịch sử phiên
            bản và kết quả học tập được giữ nguyên.
          </p>
          <button disabled={busy} onClick={submit}>
            <Archive size={17} />
            Lưu trữ lộ trình
          </button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {busy && <p role="status">Đang xử lý…</p>}
    </dialog>
  );
}
