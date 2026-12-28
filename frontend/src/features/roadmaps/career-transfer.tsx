import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeftRight,
  Download,
  Upload,
  History,
  FileJson,
  X,
  ShieldCheck,
  CircleCheck,
} from "lucide-react";
import { api, ApiError } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import type { Draft } from "./studio-model";
import css from "./transfer.module.css";

type Types = components["schemas"];
type Bundle = Types["CareerFile"];
type Report = Types["CareerPreview"];
type View = "import" | "export" | "history";
const root = "/admin/careers/transfer";
const timeoutMs = 60000;
const labels: Record<string, string> = {
  CREATE: "Tạo nháp",
  SKIP: "Giữ nguyên",
  UPDATE: "Nháp cập nhật",
  REOPEN: "Khôi phục và nhập bản nháp",
  REPLACE: "Thay thế bản nháp",
};

function explain(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 409)
      return "Bản xem trước đã hết hạn hoặc dữ liệu đã thay đổi. Hãy kiểm tra lại tệp.";
    if (error.status === 403 || error.status === 401)
      return "Cần đăng nhập lại bằng tài khoản Admin.";
    if (error.status === 404)
      return "Không tìm thấy bản đã xuất bản. Hãy tải lại danh sách.";
    if (error.status === 400 || error.status === 413)
      return "Gói không hợp lệ, vượt giới hạn hoặc thiếu tài nguyên. Hãy xuất lại từ bản đang công khai.";
    if (error.status >= 500 || error.status === 0)
      return "Chưa xác định được kết quả. Hãy xem Lịch sử nhập trước khi thử lại.";
  }
  return "Không đọc được tệp. Hãy chọn đúng tệp JSON do EduSky xuất.";
}
export function CareerTransfer({
  drafts,
  disabled,
}: {
  drafts: Draft[];
  disabled: boolean;
}) {
  const [open, set] = useState(false);
  return (
    <>
      <button
        disabled={disabled}
        onClick={() => set(true)}
        title={disabled ? "Lưu nháp trước khi chuyển dữ liệu" : undefined}
      >
        <ArrowLeftRight size={16} />
        Nhập / Xuất
      </button>
      {open && <TransferDialog drafts={drafts} close={() => set(false)} />}
    </>
  );
}
function TransferDialog({
  drafts,
  close,
}: {
  drafts: Draft[];
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState<View>("import");
  const [slug, select] = useState("");
  const [file, choose] = useState<File | null>(null);
  const [review, setReview] = useState<{
    report: Report;
    bundle: Bundle;
  } | null>(null);
  const [resolved, resolve] = useState<string[]>([]);
  const [accepted, accept] = useState(false);
  const [message, notify] = useState("");
  const [busy, wait] = useState(false);
  const [complete, finish] = useState(false);
  const [downloaded, done] = useState(false);
  const live = drafts.filter((d) => d.live && !d.archived);
  const query = useQueryClient();
  const log = useQuery({
    queryKey: ["career-import-log"],
    queryFn: () => api.get<Types["CareerImport"][]>(root + "/history"),
    enabled: tab === "history",
    gcTime: 0,
    staleTime: 0,
  });
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  function reset() {
    setReview(null);
    resolve([]);
    accept(false);
    notify("");
    done(false);
  }
  function change(next: View) {
    reset();
    choose(null);
    setTab(next);
  }
  async function download() {
    reset();
    wait(true);
    try {
      const bundle = await api.get<Bundle>(
        root + "/export" + (slug ? "?slug=" + encodeURIComponent(slug) : ""),
        { timeoutMs },
      );
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(bundle)], { type: "application/json" }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download =
        "edusky-transfer-" +
        (slug || "careers") +
        "-" +
        new Date().toISOString().slice(0, 10) +
        ".json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      done(true);
    } catch (err) {
      notify(explain(err));
    } finally {
      wait(false);
    }
  }
  async function preview() {
    if (!file) return;
    reset();
    if (!file.size || file.size > 5242880) {
      notify("Tệp cần có nội dung và không vượt quá 5 MiB.");
      return;
    }
    wait(true);
    try {
      const bundle: Bundle = JSON.parse(await file.text());
      if (
        typeof bundle?.payload !== "string" ||
        typeof bundle?.sha256 !== "string"
      )
        throw new Error();
      const report = await api.post<Report>(root + "/preview", bundle, {
        timeoutMs,
      });
      setReview({ bundle, report });
    } catch (err) {
      notify(explain(err));
    } finally {
      wait(false);
    }
  }
  async function apply() {
    if (!review?.report.ticket || !accepted || !ready) return;
    const params = new URLSearchParams();
    resolved.forEach((slug) => params.append("resolve", slug));
    wait(true);
    notify("");
    try {
      await api.post(
        root +
          "/confirm/" +
          review.report.ticket +
          (resolved.length ? "?" + params.toString() : ""),
        review.bundle,
        {
          timeoutMs,
        },
      );
      finish(true);
      await query.invalidateQueries({ queryKey: ["career-import-log"] });
    } catch (err) {
      reset();
      notify(explain(err));
    } finally {
      wait(false);
    }
  }
  function exit() {
    if (busy) return;
    if (complete) window.location.reload();
    else close();
  }
  const summary = review?.report.summary;
  const changes = summary?.tracks.filter((t) => t.action !== "SKIP") ?? [];
  const pending = changes.filter(
    (t) => t.action === "REOPEN" || t.action === "REPLACE",
  );
  const ready = pending.every((t) => resolved.includes(t.slug));
  function authorize(slugs: string[]) {
    accept(false);
    resolve(slugs);
  }
  return (
    <dialog
      aria-labelledby="transfer-title"
      ref={dialog}
      className={css.dialog}
      onCancel={(e) => {
        e.preventDefault();
        exit();
      }}
    >
      <header>
        <div>
          <h2 id="transfer-title">Chuyển dữ liệu lộ trình</h2>
          <p>Chỉ dành cho quản trị viên</p>
        </div>
        <button disabled={busy} onClick={exit} aria-label="Đóng">
          <X size={18} />
        </button>
      </header>
      {complete ? (
        <section className={css.success} role="status">
          <CircleCheck size={32} />
          <h3>Đã nhập {changes.length} bản nháp</h3>
          <p>{changes.map((t) => t.name).join(", ")}</p>
          <p>
            Bản lộ trình đang hiển thị vẫn được giữ nguyên. Xem lại từng bản
            nháp trước khi xuất bản.
          </p>
          <button className={css.primary} onClick={exit} disabled={busy}>
            Mở danh sách đã cập nhật
          </button>
        </section>
      ) : (
        <>
          <nav aria-label="Chuyển dữ liệu">
            {(
              [
                ["import", "Nhập tệp", Upload],
                ["export", "Xuất tệp", Download],
                ["history", "Lịch sử nhập", History],
              ] as const
            ).map(([key, title, Icon]) => (
              <button
                key={key}
                disabled={busy}
                aria-pressed={tab === key}
                onClick={() => change(key)}
              >
                <Icon size={16} />
                {title}
              </button>
            ))}
          </nav>
          <div className={css.content}>
            {tab === "export" && (
              <>
                <label>
                  Phạm vi xuất
                  <select
                    disabled={busy || !live.length}
                    value={slug}
                    onChange={(e) => {
                      select(e.target.value);
                      reset();
                    }}
                  >
                    <option value="">
                      Tất cả lộ trình đang công khai ({live.length})
                    </option>
                    {live.map((d) => (
                      <option key={d.slug} value={d.slug}>
                        {d.slug} · v{d.live}
                      </option>
                    ))}
                  </select>
                </label>
                <p>
                  Gói gồm bản đã xuất bản, đề đầu vào, bài học liên kết, quiz và
                  bài lập trình. Không kèm tài khoản, lịch sử làm bài hay tiến
                  độ cá nhân.
                </p>
                <p className={css.warn}>
                  Tệp có đáp án, test ẩn và có thể chứa lời giải. Chỉ lưu trên
                  máy tin cậy và không đưa vào Git.
                </p>
                <button
                  className={css.primary}
                  onClick={download}
                  disabled={busy || !live.length}
                >
                  <Download size={16} />
                  Tải gói JSON
                </button>
                {downloaded && (
                  <p role="status">
                    Đã tạo gói. Kiểm tra thư mục tải xuống của trình duyệt.
                  </p>
                )}
              </>
            )}
            {tab === "import" && (
              <>
                <label className={css.file}>
                  <span>
                    <FileJson size={19} />
                    Gói EduSky · JSON, tối đa 5 MiB
                  </span>
                  <input
                    type="file"
                    accept=".json,application/json"
                    disabled={busy}
                    onChange={(e) => {
                      choose(e.target.files?.[0] ?? null);
                      reset();
                    }}
                  />
                </label>
                {!summary && (
                  <>
                    <p>
                      Chỉ chọn tệp từ nguồn tin cậy. Bước kiểm tra đối chiếu với
                      dữ liệu hiện có và chưa nhập nội dung.
                    </p>
                    <button
                      className={css.primary}
                      disabled={!file || busy}
                      onClick={preview}
                    >
                      Kiểm tra tệp
                    </button>
                  </>
                )}
                {summary && (
                  <>
                    <h3>Kết quả đối chiếu</h3>
                    {pending.length > 0 && review?.report.ticket && (
                      <section className={css.resolve}>
                        <strong>
                          Cần xác nhận · {resolved.length}/{pending.length} lộ
                          trình
                        </strong>
                        <p>
                          Bản cũ được giữ trong Lịch sử. Lộ trình lưu trữ sẽ trở
                          về bản nháp riêng tư. Bản đang công khai vẫn hiển thị
                          cho đến khi bạn xuất bản lại.
                        </p>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            authorize(ready ? [] : pending.map((t) => t.slug))
                          }
                        >
                          {ready
                            ? "Bỏ chọn tất cả"
                            : "Áp dụng cho cả " + pending.length + " lộ trình"}
                        </button>
                      </section>
                    )}
                    <ul>
                      {summary.tracks.map((t) => (
                        <li key={t.slug}>
                          <div>
                            <strong>{t.name}</strong>
                            <small>
                              {t.slug} {t.revision > 0 && "· v" + t.revision}
                            </small>
                          </div>
                          {review?.report.ticket &&
                          (t.action === "REOPEN" || t.action === "REPLACE") ? (
                            <label className={css.resolveChoice}>
                              <input
                                disabled={busy}
                                type="checkbox"
                                aria-label={labels[t.action] + " · " + t.name}
                                checked={resolved.includes(t.slug)}
                                onChange={(e) =>
                                  authorize(
                                    e.target.checked
                                      ? [...resolved, t.slug]
                                      : resolved.filter((s) => s !== t.slug),
                                  )
                                }
                              />
                              {labels[t.action]}
                            </label>
                          ) : (
                            <span>{labels[t.action]}</span>
                          )}
                        </li>
                      ))}
                    </ul>
                    <p>
                      Dự kiến thêm {summary.courses.length} khóa,{" "}
                      {summary.lessons} bài học, {summary.quizzes} quiz,{" "}
                      {summary.tasks} bài tập và {summary.tests} test case. Dùng
                      lại {summary.reused} bài học.
                    </p>
                    {!!summary.courses.length && (
                      <p>Khóa mới · {summary.courses.join(", ")}</p>
                    )}
                    {review && <Contents payload={review.bundle.payload} />}
                    {summary.conflicts.length ? (
                      <section role="alert" className={css.warn}>
                        <strong>
                          Dừng nhập toàn bộ gói · {summary.conflicts.length}{" "}
                          xung đột
                        </strong>
                        {summary.conflicts.map((c, i) => (
                          <p key={i}>{c}</p>
                        ))}
                      </section>
                    ) : review?.report.ticket ? (
                      <>
                        <p className={css.safe}>
                          <ShieldCheck size={18} />
                          Không ghi đè bài đã có hoặc thay đổi kết quả học tập.
                          Xác nhận trong 15 phút.
                        </p>
                        {!ready && (
                          <p className={css.warn}>
                            Xác nhận từng mục còn lại hoặc chọn áp dụng cho tất
                            cả. Gói được nhập trong một lần.
                          </p>
                        )}
                        <label className={css.confirm}>
                          <input
                            type="checkbox"
                            checked={accepted}
                            disabled={busy || !ready}
                            onChange={(e) => accept(e.target.checked)}
                          />
                          {summary.courses.length
                            ? "Tôi đồng ý công khai ngay các khóa và tài nguyên mới. Lộ trình sẽ được lưu nháp."
                            : "Tôi đã kiểm tra và đồng ý lưu bản nháp lộ trình."}
                        </label>
                        <button
                          className={css.primary}
                          onClick={apply}
                          disabled={!ready || !accepted || busy}
                        >
                          Xác nhận nhập {changes.length} bản nháp
                        </button>
                      </>
                    ) : (
                      <p className={css.safe}>
                        Dữ liệu đã trùng khớp. Không cần nhập lại.
                      </p>
                    )}
                    <button disabled={busy} onClick={preview}>
                      Kiểm tra lại
                    </button>
                  </>
                )}
              </>
            )}
            {tab === "history" &&
              (log.isPending ? (
                <p>Đang tải…</p>
              ) : log.isError ? (
                <button onClick={() => void log.refetch()}>
                  Tải lại lịch sử
                </button>
              ) : log.data.length ? (
                <>
                  <p>20 lần nhập thành công gần nhất</p>
                  <ul>
                    {log.data.map((row) => (
                      <li key={row.ticket}>
                        <div>
                          <strong>{row.slugs}</strong>
                          <small>
                            {new Date(row.appliedAt).toLocaleString("vi-VN")} ·
                            Admin #{row.actor ?? "—"}
                          </small>
                          <small>
                            {row.courses} khóa · {row.lessons} bài học ·{" "}
                            {row.exercises} bài tập
                          </small>
                        </div>
                        <span>{row.drafts} bản nháp</span>
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p>Chưa có lần nhập thành công.</p>
              ))}
            {busy && <p role="status">Đang xử lý…</p>}
            {message && (
              <p role="alert" className={css.warn}>
                {message}
              </p>
            )}
          </div>
        </>
      )}
    </dialog>
  );
}

// Only called after server verification. Render the submitted text without executing markup or code.
function Contents({ payload }: { payload: string }) {
  const pack = JSON.parse(payload) as {
    lessons: {
      id: number;
      page: {
        course: { title: string };
        title: string;
        body: string;
        quiz: { prompt: string }[];
      };
    }[];
    tasks: {
      id: number;
      lessonId: number;
      exercise: { title: string; statement: string; tests: unknown[] };
    }[];
  };
  return (
    <details className={css.inspect}>
      <summary>Xem nội dung · {pack.lessons.length} bài học</summary>
      <div>
        {pack.lessons.map(({ id, page }) => (
          <details key={id}>
            <summary>
              {page.course.title} / {page.title}
            </summary>
            <pre>{page.body}</pre>
            {page.quiz.map((q, i) => (
              <p key={i}>Quiz · {q.prompt}</p>
            ))}
            {pack.tasks
              .filter((t) => t.lessonId === id)
              .map(({ id: task, exercise }) => (
                <section key={task}>
                  <strong>
                    {exercise.title} · {exercise.tests.length} test case
                  </strong>
                  <pre>{exercise.statement}</pre>
                </section>
              ))}
          </details>
        ))}
      </div>
    </details>
  );
}
