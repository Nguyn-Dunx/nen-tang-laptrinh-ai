"use client";
import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  Copy,
  Eye,
  GripVertical,
  History,
  Plus,
  Save,
  Send,
  Archive,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import { api, ApiError } from "@/lib/api/client";
import { useAuth } from "@/features/auth/use-auth";
import { CourseArt } from "@/features/courses/course-art";
import { ErrorState, LoadingState } from "@/components/feedback";
import {
  blankSkill,
  fresh,
  moved,
  problems,
  type Draft,
  type Doc,
  type Operation,
  type Resource,
  type Version,
  type Stage,
} from "./studio-model";
import {
  Overview,
  StageFields,
  SkillFields,
  Exam,
  Order,
} from "./studio-fields";
import s from "./studio.module.css";
import { CareerTransfer } from "./career-transfer";

const root = "/admin/careers";
const actions: Record<string, string> = {
  IMPORT: "Dữ liệu ban đầu",
  CREATE: "Tạo nháp",
  SAVE: "Lưu nháp",
  PUBLISH: "Xuất bản",
  RESTORE: "Khôi phục",
  ARCHIVE: "Lưu trữ",
};
function state(d: Draft) {
  return d.archived
    ? "Lưu trữ"
    : d.live === d.revision
      ? "Đã xuất bản"
      : d.live
        ? "Đang chỉnh sửa"
        : "Nháp";
}
export function CareerStudio() {
  const { user } = useAuth();
  const catalog = useQuery({
    queryKey: ["career-editor", user?.id],
    queryFn: ({ signal }) => api.get<Draft[]>(root, { signal }),
    gcTime: 0,
  });
  const resources = useQuery({
    queryKey: ["career-resources", user?.id],
    queryFn: ({ signal }) =>
      api.get<Resource[]>(root + "/resources", { signal }),
    gcTime: 0,
  });
  if (catalog.isError || resources.isError)
    return (
      <ErrorState
        error={catalog.error ?? resources.error}
        retry={() => {
          void catalog.refetch();
          void resources.refetch();
        }}
      />
    );
  if (!catalog.data || !resources.data)
    return <LoadingState label="Đang tải nội dung…" />;
  return (
    <Workbench
      key={user?.id}
      drafts={catalog.data}
      resources={resources.data}
    />
  );
}

type Tab = "meta" | "skills" | "quiz" | "preview" | "history";
function Workbench({
  drafts,
  resources,
}: {
  drafts: Draft[];
  resources: Resource[];
}) {
  const client = useQueryClient();
  const [draft, set] = useState<Draft>(() => drafts[0] ?? fresh(1));
  const [dirty, mark] = useState(false);
  const [tab, show] = useState<Tab>(drafts.length ? "skills" : "meta");
  const [si, stage] = useState(0);
  const [ki, skill] = useState(-1);
  const [notice, notify] = useState("");
  const [search, filter] = useState("");
  const [review, reviewing] = useState(false);
  const doc = draft.document;
  const step = doc.stages[si];
  const item = step.skills[ki];
  const issues = problems(doc, resources);
  const versions = useQuery({
    queryKey: ["career-history", draft.slug, draft.revision],
    queryFn: ({ signal }) =>
      api.get<Version[]>(root + "/" + draft.slug + "/history", { signal }),
    enabled: tab === "history" && draft.revision > 0,
  });
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function choose(next: Draft) {
    if (dirty && !confirm("Bỏ các thay đổi chưa lưu?")) return;
    set(next);
    mark(!next.revision);
    show(next.revision ? "skills" : "meta");
    stage(0);
    skill(-1);
    notify("");
    reviewing(false);
  }
  function edit(next: Draft) {
    set(next);
    mark(true);
    notify("");
  }
  function update(patch: Partial<Doc>) {
    edit({ ...draft, document: { ...doc, ...patch } });
  }
  function patch(p: Partial<Stage>) {
    update({
      stages: doc.stages.map((s, i) => (si === i ? { ...s, ...p } : s)),
    });
  }
  const save = useMutation({
    mutationFn: ({ op, source }: { op: Operation; source?: number }) => {
      const dest = root + "/" + draft.slug;
      return op === "SAVE"
        ? api.put<Draft>(dest, { revision: draft.revision, document: doc })
        : api.post<Draft>(dest + "/actions", {
            revision: draft.revision,
            action: op,
            source,
          });
    },
    onSuccess: async (newDraft, { op }) => {
      set(newDraft);
      mark(false);
      reviewing(false);
      notify(actions[op] + " thành công · v" + newDraft.revision);
      if (op === "RESTORE") {
        show("skills");
        stage(0);
        skill(-1);
      }
      await Promise.all(
        ["career-editor", "career-resources", "careers"].map((k) =>
          client.invalidateQueries({ queryKey: [k] }),
        ),
      );
    },
    onError: async (error) => {
      notify(
        error instanceof ApiError && error.status === 409
          ? "Tên đường dẫn đã tồn tại hoặc bản nháp vừa được thay đổi. Chọn lại lộ trình để nạp bản mới."
          : "Không thể lưu. Kiểm tra thông tin và các tài nguyên còn công khai.",
      );
      await Promise.all(
        ["career-editor", "career-resources"].map((k) =>
          client.invalidateQueries({ queryKey: [k] }),
        ),
      );
    },
  });
  function commit(op: Operation, source?: number) {
    if (op === "SAVE") {
      if (
        !doc.name.trim() ||
        !/^([a-z]+-)*[a-z]+$/.test(draft.slug) ||
        !Number.isInteger(doc.position) ||
        doc.position < 1 ||
        doc.position > 9999
      ) {
        show("meta");
        notify("Nhập tên, đường dẫn hợp lệ và thứ tự từ 1 đến 9999.");
        return;
      }
    } else if (dirty || !draft.revision) {
      notify("Lưu nháp trước khi thực hiện thao tác này.");
      return;
    }
    if (op === "PUBLISH") {
      reviewing(true);
      if (issues.length) return;
      if (
        !confirm(
          "Xuất bản bản nháp này cho học viên? Kết quả đầu vào cũ được lưu trong lịch sử.",
        )
      )
        return;
    }
    if (
      op === "ARCHIVE" &&
      !confirm(
        "Ẩn lộ trình khỏi danh sách học viên? Lịch sử và tiến độ vẫn được giữ.",
      )
    )
      return;
    if (
      op === "RESTORE" &&
      !confirm(
        "Tạo bản nháp từ phiên bản " +
          source +
          "? Nội dung công khai chưa thay đổi.",
      )
    )
      return;
    notify("");
    save.mutate({ op, source });
  }
  function shiftStage(from: number, to: number) {
    update({ stages: moved(doc.stages, from, to) });
    stage(to);
    skill(-1);
  }
  function shiftSkill(from: number, to: number) {
    patch({ skills: moved(step.skills, from, to) });
    skill(to);
  }
  return (
    <div className={s.studio}>
      <header className={s.top}>
        <h1>Lộ trình nghề nghiệp</h1>
        <div className={s.actions}>
          <CareerTransfer drafts={drafts} disabled={dirty || save.isPending} />
          <button
            onClick={() => choose(fresh(drafts.length + 1))}
            disabled={save.isPending}
          >
            <Plus size={17} />
            Tạo lộ trình
          </button>
          <button
            disabled={save.isPending || !draft.revision}
            onClick={() =>
              choose({
                ...draft,
                slug: "",
                revision: 0,
                live: null,
                archived: false,
                document: {
                  ...doc,
                  name: (doc.name + " (bản sao)").slice(0, 80),
                  position: drafts.length + 1,
                },
              })
            }
          >
            <Copy size={16} />
            Nhân bản
          </button>
          <button
            disabled={save.isPending || (!dirty && !!draft.revision)}
            onClick={() => commit("SAVE")}
          >
            <Save size={16} />
            Lưu nháp
          </button>
          <button
            className={s.primary}
            disabled={
              save.isPending ||
              (!dirty && !!draft.live && draft.live === draft.revision)
            }
            onClick={() => commit("PUBLISH")}
          >
            <Send size={16} />
            Xuất bản
          </button>
        </div>
      </header>
      <div role="status" className={s.status}>
        {save.isPending
          ? "Đang lưu…"
          : notice ||
            (dirty
              ? "Có thay đổi chưa lưu"
              : draft.revision
                ? "Bản sửa v" + draft.revision
                : "Lộ trình mới")}
        {draft.live && !draft.archived && (
          <span>Đang hiển thị v{draft.live}</span>
        )}
        <button onClick={() => reviewing(!review)}>
          {issues.length
            ? "Cần sửa " + issues.length + " mục"
            : "Đủ điều kiện xuất bản"}
        </button>
      </div>
      {review && issues.length > 0 && (
        <ul className={s.errors} role="alert">
          {issues.map((text, i) => (
            <li key={i}>{text}</li>
          ))}
        </ul>
      )}
      <fieldset disabled={save.isPending} className={s.work}>
        <aside className={s.library}>
          <h2>Danh sách ({drafts.length})</h2>
          <input
            type="search"
            aria-label="Tìm lộ trình"
            placeholder="Tìm lộ trình…"
            value={search}
            onChange={(e) => filter(e.target.value)}
          />
          <div>
            {drafts
              .filter((d) =>
                (d.document.name + " " + d.slug)
                  .toLowerCase()
                  .includes(search.trim().toLowerCase()),
              )
              .map((d) => (
                <button
                  key={d.slug}
                  aria-pressed={draft.revision > 0 && draft.slug === d.slug}
                  onClick={() => choose(d)}
                >
                  <CourseArt course={{ slug: d.document.cover, title: "" }} />
                  <span>
                    {d.document.name}
                    <small>
                      {state(d)} · v{d.revision}
                    </small>
                  </span>
                </button>
              ))}
          </div>
        </aside>
        <section className={s.body}>
          <div className={s.tabs}>
            {(
              [
                ["meta", "Thông tin"],
                ["skills", "Cấp bậc và kỹ năng"],
                ["quiz", "Đầu vào"],
                ["preview", "Xem trước"],
                ["history", "Lịch sử"],
              ] as const
            ).map(([key, text]) => (
              <button
                key={key}
                aria-pressed={tab === key}
                onClick={() => show(key)}
              >
                {key === "preview" ? (
                  <Eye size={16} />
                ) : key === "history" ? (
                  <History size={16} />
                ) : null}
                {text}
              </button>
            ))}
          </div>
          {tab === "skills" ? (
            <div className={s.split}>
              <div className={s.tree}>
                <h2>{doc.name || "Lộ trình mới"}</h2>
                <small>Kéo để đổi thứ tự hoặc dùng các nút mũi tên.</small>
                {doc.stages.map((row, i) => (
                  <div key={row.level}>
                    <div
                      className={s.line}
                      data-selected={si === i}
                      draggable
                      onDragStart={(e) =>
                        e.dataTransfer.setData("text/stage", String(i))
                      }
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => {
                        e.preventDefault();
                        const from = e.dataTransfer.getData("text/stage");
                        if (from !== "") shiftStage(Number(from), i);
                      }}
                    >
                      <button
                        aria-expanded={si === i}
                        onClick={() => {
                          stage(i);
                          skill(-1);
                        }}
                      >
                        <GripVertical size={15} />
                        {row.label || row.level} ({row.skills.length})
                        {si === i ? (
                          <ChevronDown size={15} />
                        ) : (
                          <ChevronRight size={15} />
                        )}
                      </button>
                      <Order
                        index={i}
                        count={4}
                        move={(to) => shiftStage(i, to)}
                        label={row.label}
                      />
                    </div>
                    {si === i && (
                      <>
                        {row.skills.map((k, j) => (
                          <div
                            className={s.line}
                            data-child="true"
                            data-selected={j === ki}
                            key={j}
                            draggable
                            onDragStart={(e) =>
                              e.dataTransfer.setData("text/skill", String(j))
                            }
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={(e) => {
                              e.preventDefault();
                              const from = e.dataTransfer.getData("text/skill");
                              if (from !== "") shiftSkill(Number(from), j);
                            }}
                          >
                            <button
                              aria-pressed={ki === j}
                              onClick={() => skill(j)}
                            >
                              <GripVertical size={14} />
                              {k.title || "Kỹ năng mới"}
                            </button>
                            <Order
                              index={j}
                              count={row.skills.length}
                              move={(to) => shiftSkill(j, to)}
                              label={k.title}
                            />
                          </div>
                        ))}
                        <button
                          className={s.add}
                          disabled={row.skills.length >= 40}
                          onClick={() => {
                            patch({ skills: [...step.skills, blankSkill()] });
                            skill(step.skills.length);
                          }}
                        >
                          <Plus size={15} />
                          Thêm kỹ năng
                        </button>
                      </>
                    )}
                  </div>
                ))}
              </div>
              <div className={s.form} key={si + "-" + ki + "-" + draft.slug}>
                {item ? (
                  <SkillFields
                    item={item}
                    resources={resources}
                    patch={(p) =>
                      patch({
                        skills: step.skills.map((k, j) =>
                          j === ki ? { ...k, ...p } : k,
                        ),
                      })
                    }
                    remove={() => {
                      if (confirm("Xóa kỹ năng khỏi bản nháp?")) {
                        patch({
                          skills: step.skills.filter((_, i) => i !== ki),
                        });
                        skill(-1);
                      }
                    }}
                  />
                ) : (
                  <StageFields
                    step={step}
                    resources={resources}
                    patch={patch}
                  />
                )}
              </div>
            </div>
          ) : (
            <div className={s.form}>
              {tab === "meta" && (
                <Overview
                  doc={doc}
                  slug={draft.slug}
                  changeSlug={(slug) => edit({ ...draft, slug })}
                  locked={!!draft.revision}
                  update={update}
                />
              )}
              {tab === "quiz" && <Exam doc={doc} update={update} />}
              {tab === "preview" && (
                <Preview
                  doc={doc}
                  index={si}
                  change={(i) => {
                    stage(i);
                    skill(-1);
                  }}
                  resources={resources}
                />
              )}
              {tab === "history" && (
                <>
                  <h3>Lịch sử phiên bản</h3>
                  <p>
                    Khôi phục tạo một bản nháp mới. Học viên vẫn thấy bản đã
                    xuất bản.
                  </p>
                  {!draft.revision ? (
                    <p>Hãy lưu bản nháp đầu tiên.</p>
                  ) : versions.isError ? (
                    <button onClick={() => void versions.refetch()}>
                      Tải lại lịch sử
                    </button>
                  ) : (
                    versions.data?.map((v) => (
                      <div className={s.record} key={v.revision}>
                        <div>
                          <strong>
                            v{v.revision} · {actions[v.action]}
                          </strong>
                          <small>
                            {new Date(v.createdAt).toLocaleString("vi-VN")} ·{" "}
                            {v.actor ? "Admin #" + v.actor : "Hệ thống"}
                          </small>
                        </div>
                        {v.revision !== draft.revision && (
                          <button onClick={() => commit("RESTORE", v.revision)}>
                            Khôi phục v{v.revision}
                          </button>
                        )}
                      </div>
                    ))
                  )}
                  {!!draft.revision && !draft.archived && (
                    <button
                      className={s.remove}
                      onClick={() => commit("ARCHIVE")}
                    >
                      <Archive size={16} />
                      Lưu trữ lộ trình
                    </button>
                  )}
                  {draft.archived && (
                    <p>Đã lưu trữ. Xuất bản lại để hiển thị cho học viên.</p>
                  )}
                </>
              )}
            </div>
          )}
        </section>
      </fieldset>
    </div>
  );
}
function Preview({
  doc,
  index,
  change,
  resources,
}: {
  doc: Doc;
  index: number;
  change: (i: number) => void;
  resources: Resource[];
}) {
  const step = doc.stages[index];
  const lab = (id: number | null) =>
    resources.find((r) => r.exerciseId === id)?.exercise;
  return (
    <div className={s.preview}>
      <div>
        <CourseArt course={{ slug: doc.cover, title: "" }} />
        {doc.stages.map((row, i) => (
          <button
            key={row.level}
            aria-pressed={i === index}
            onClick={() => change(i)}
          >
            {row.label} · {row.experience}
          </button>
        ))}
      </div>
      <article>
        <h2>{doc.name}</h2>
        <p>{doc.summary}</p>
        <h3>{step.title}</h3>
        <p>{step.goal}</p>
        {step.skills.map((k, i) => {
          const r = resources.find((r) => r.id === k.lessonId);
          return (
            <section key={i}>
              <strong>
                {k.title} {!k.mandatory && "· Tự chọn"}
              </strong>
              <p>{k.description}</p>
              <small>
                {r ? r.course + " / " + r.title : "Chưa liên kết bài học"}
                {k.needsQuiz && " · Quiz"}
                {k.exerciseId && " · " + lab(k.exerciseId)}
              </small>
            </section>
          );
        })}
        {step.labId && <p>Bài lập trình · {lab(step.labId)}</p>}
        <h4>{step.project}</h4>
        {step.checks.map((c, i) => (
          <p key={i}>
            <Check size={16} /> {c}
          </p>
        ))}
      </article>
    </div>
  );
}
