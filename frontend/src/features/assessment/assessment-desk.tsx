"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Code2, ListChecks, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useState, useEffect } from "react";
import { LoadingState, ErrorState } from "@/components/feedback";
import { PageNavigation } from "@/components/page-navigation";
import { Markdown } from "@/components/markdown";
import { useAuth } from "@/features/auth/use-auth";
import { api, ApiError, getErrorMessage } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import { ExerciseFields, blank } from "./exercise-fields";
import { QuizFields, emptyQuestion } from "./quiz-fields";
import styles from "./assessment.module.css";

type S = components["schemas"];
type Detail = S["ProposalDetail"];
type Document = S["ProposalDocument"];
type Kind = S["ProposalSummary"]["kind"];
type Decision = S["ProposalReview"]["decision"];
const states: Record<S["ProposalState"], string> = {
  DRAFT: "Bản nháp",
  CHECKING: "Đang kiểm tra",
  CHECK_FAILED: "Kiểm tra chưa đạt",
  VERIFIED: "Đã qua bộ test",
  IN_REVIEW: "Chờ duyệt",
  CHANGES_REQUESTED: "Cần chỉnh sửa",
  APPROVED: "Đã duyệt",
  PUBLISHED: "Đã xuất bản",
};

export function AssessmentDesk({ admin }: { admin: boolean }) {
  const auth = useAuth();
  if (auth.isPending) return <LoadingState />;
  if (auth.error) return <ErrorState error={auth.error} />;
  if (auth.user?.role !== (admin ? "ADMIN" : "AUTHOR"))
    return (
      <p role="alert">
        Bạn cần đăng nhập đúng vai trò để truy cập khu vực này.
      </p>
    );
  return <Desk key={auth.user.id} admin={admin} userId={auth.user.id} />;
}

function Desk({ admin, userId }: { admin: boolean; userId: number }) {
  const base = admin ? "/admin/reviews/proposals" : "/author/proposals";
  const client = useQueryClient();
  const key = ["proposals", userId, admin];
  const [page, setPage] = useState(0);
  const [active, setActive] = useState<number | Kind | null>(null);
  const [dirty, setDirty] = useState(false);
  const [pending, setPending] = useState(false);
  const list = useQuery({
    queryKey: [...key, "list", page],
    queryFn: ({ signal }) =>
      api.get<S["ProposalPage"]>(base + "?page=" + page, { signal }),
    gcTime: 0,
  });
  const targets = useQuery({
    queryKey: [...key, "targets"],
    queryFn: ({ signal }) =>
      api.get<S["ProposalTargetList"]>(base + "/targets", { signal }),
    enabled: !admin,
  });
  const selected = useQuery({
    queryKey: [...key, active],
    enabled: typeof active === "number",
    gcTime: 0,
    queryFn: ({ signal }) => api.get<Detail>(base + "/" + active, { signal }),
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    refetchInterval: (q) =>
      q.state.data?.summary.state === "CHECKING" ? 1400 : false,
  });
  const refreshList = list.refetch;
  useEffect(() => {
    if (selected.data && selected.data.summary.state !== "CHECKING")
      void refreshList();
  }, [selected.data, refreshList]);
  useEffect(() => {
    if (!dirty) return;
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function leave() {
    return !pending && (!dirty || window.confirm("Bỏ các thay đổi chưa lưu?"));
  }
  function open(value: typeof active) {
    if (value === active || !leave()) return;
    setDirty(false);
    setActive(value);
  }
  function saved(detail: Detail) {
    setDirty(false);
    setPending(false);
    client.setQueryData([...key, detail.summary.id], detail);
    setActive(detail.summary.id);
    setPage(0);
    void client.invalidateQueries({ queryKey: [...key, "list"] });
    if (detail.summary.state === "PUBLISHED") {
      void client.invalidateQueries({ queryKey: ["lesson-exercises"] });
      void client.invalidateQueries({ queryKey: ["lesson-quiz"] });
    }
  }
  const data = typeof active === "number" ? selected.data : undefined;
  const kind = typeof active === "string" ? active : data?.summary.kind;
  return (
    <div className={styles.desk}>
      <Link
        className="back-link"
        href={admin ? "/admin/reviews" : "/author"}
        onClick={(e) => {
          if (!leave()) e.preventDefault();
        }}
      >
        <ArrowLeft size={16} />
        {admin ? "Rà soát nội dung" : "Bàn biên soạn"}
      </Link>
      <div className={styles.header}>
        <div>
          <h1>{admin ? "Duyệt bài tập & quiz" : "Bài tập & quiz"}</h1>
          <p>
            {admin
              ? "Đối chiếu lời giải, bộ test và đáp án trước khi xuất bản."
              : "Chọn bài học được giao để soạn bài tập Python hoặc quiz cuối bài."}
          </p>
        </div>
        {!admin && !!targets.data?.length && (
          <div className={styles.actions}>
            <button
              className="button button-secondary"
              onClick={() => open("QUIZ")}
            >
              <ListChecks size={17} /> Tạo quiz
            </button>
            <button
              className="button button-primary"
              onClick={() => open("EXERCISE")}
            >
              <Code2 size={17} /> Tạo bài tập
            </button>
          </div>
        )}
      </div>
      <div className={styles.layout}>
        <aside className={styles.sidebar} aria-label="Danh sách bản soạn">
          <div className={styles.row}>
            <strong>
              {admin ? "Hàng đợi và lịch sử" : "Bản soạn của tôi"} (
              {list.data?.totalElements ?? 0})
            </strong>
            <button
              className="icon-button"
              aria-label="Làm mới danh sách"
              disabled={list.isFetching || pending}
              onClick={() => {
                void refreshList();
                if (!dirty && typeof active === "number")
                  void selected.refetch();
                if (!admin) void targets.refetch();
              }}
            >
              <RefreshCw size={15} />
            </button>
          </div>
          {list.isPending ? (
            <LoadingState />
          ) : list.isError ? (
            <ErrorState error={list.error} retry={() => void list.refetch()} />
          ) : (
            <>
              {!list.data.items.length && <p>Chưa có bản soạn nào.</p>}
              {list.data.items.map((item) => (
                <button
                  key={item.id}
                  className={styles.item}
                  aria-pressed={item.id === active}
                  onClick={() => open(item.id)}
                >
                  <small>
                    {item.kind === "QUIZ" ? "Quiz" : "Python"} · #{item.id}
                  </small>
                  <strong>{item.title}</strong>
                  <span>{item.target.lessonTitle}</span>
                  <span className={styles.badge}>{states[item.state]}</span>
                </button>
              ))}
              <PageNavigation {...list.data} onPage={setPage} />
            </>
          )}
        </aside>
        <div className={styles.panel}>
          {targets.isError && !admin ? (
            <ErrorState
              error={targets.error}
              retry={() => void targets.refetch()}
            />
          ) : typeof active === "number" && selected.isError ? (
            <ErrorState
              error={selected.error}
              retry={() => void selected.refetch()}
            />
          ) : typeof active === "number" && selected.isPending ? (
            <LoadingState />
          ) : kind ? (
            <Editor
              key={data ? data.summary.id + "-" + data.summary.revision : kind}
              admin={admin}
              base={base}
              targets={targets.data ?? []}
              data={data}
              kind={kind}
              saved={saved}
              setDirty={setDirty}
              setPending={setPending}
              reload={() => {
                if (leave()) {
                  setDirty(false);
                  void selected.refetch();
                }
              }}
            />
          ) : (
            <div className={styles.empty}>
              <ListChecks size={34} aria-hidden />
              <h2>
                {admin
                  ? "Chọn nội dung để duyệt"
                  : targets.data?.length
                    ? "Bắt đầu biên soạn"
                    : "Chưa có bài học được giao"}
              </h2>
              <p>
                {admin
                  ? "Bản chờ duyệt và đã duyệt được ưu tiên ở đầu danh sách."
                  : targets.data?.length
                    ? "Tạo bản mới hoặc chọn một bản đã lưu bên trái. Bài tập cần vượt qua toàn bộ test trước khi gửi duyệt."
                    : "Hãy kiểm tra phân công khóa học và trạng thái xuất bản bài học với Admin."}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

type EditorProps = {
  admin: boolean;
  base: string;
  targets: S["ProposalTargetList"];
  data?: Detail;
  kind: Kind;
  saved: (detail: Detail) => void;
  setDirty: (value: boolean) => void;
  setPending: (value: boolean) => void;
  reload: () => void;
};

function Editor({
  admin,
  base,
  targets,
  data,
  kind,
  saved,
  setDirty,
  setPending,
  reload,
}: EditorProps) {
  const [lesson, setLesson] = useState(
    data?.summary.target.lessonId ?? targets[0]?.lessonId,
  );
  const [doc, setDoc] = useState<Document>(
    () =>
      data?.document ??
      (kind === "QUIZ"
        ? { questions: [emptyQuestion()] }
        : { exercise: blank }),
  );
  const [comment, setComment] = useState("");
  const [preview, setPreview] = useState(false);
  const state = data?.summary.state ?? "DRAFT";
  const path = base + "/" + data?.summary.id;
  const revision = data?.summary.revision;
  const readOnly =
    admin ||
    !["DRAFT", "CHECK_FAILED", "VERIFIED", "CHANGES_REQUESTED"].includes(state);
  const dirty = !data || JSON.stringify(doc) !== JSON.stringify(data.document);
  const mutate = useMutation({
    mutationFn: (action: "save" | "checks" | "submissions" | Decision) => {
      if (action === "save")
        return data
          ? api.put<Detail>(path, { revision, document: doc })
          : api.post<Detail>(base, { lessonId: lesson, document: doc });
      if (action === "checks" || action === "submissions")
        return api.post<Detail>(path + "/" + action, { revision });
      return api.post<Detail>(path + "/decisions", {
        revision,
        decision: action,
        comment,
      });
    },
    onMutate: () => setPending(true),
    onSuccess: saved,
    onSettled: () => setPending(false),
  });
  function update(next: Document) {
    setDoc(next);
    setDirty(true);
  }
  const busy = mutate.isPending;
  return (
    <form
      className="admin-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (!readOnly && !busy && dirty) mutate.mutate("save");
      }}
    >
      <div className={styles.row}>
        <h2>{kind === "QUIZ" ? "Quiz cuối bài" : "Python · So khớp đầu ra"}</h2>
        <span className={styles.badge} role="status">
          {states[state]}
          {revision ? ` · v${revision}` : ""}
        </span>
      </div>
      {data ? (
        <p>
          {data.summary.target.courseTitle} / {data.summary.target.lessonTitle}{" "}
          · Tác giả #{data.summary.authorId}
        </p>
      ) : (
        <label className="form-field">
          Bài học được giao
          <select
            className="input"
            required
            value={lesson ?? ""}
            onChange={(e) => setLesson(Number(e.target.value))}
          >
            {targets.map((t) => (
              <option key={t.lessonId} value={t.lessonId}>
                {t.courseTitle} / {t.lessonTitle}
              </option>
            ))}
          </select>
        </label>
      )}
      {data?.events.some((e) => e.comment) && (
        <div className={styles.explain}>
          <strong>Nhận xét gần nhất</strong>
          <p>{data.events.find((e) => e.comment)?.comment}</p>
        </div>
      )}
      {doc.exercise && (
        <>
          <p>
            Lưu lời giải riêng và ít nhất một test công khai, một test ẩn.
            Worker kiểm tra từng test trước khi gửi duyệt.
          </p>
          <button
            type="button"
            className="text-link"
            onClick={() => setPreview(!preview)}
          >
            {preview ? "Đóng xem trước" : "Xem trước đề bài"}
          </button>
          {preview && (
            <Markdown allowImages={false}>
              {doc.exercise.statementMarkdown}
            </Markdown>
          )}
        </>
      )}
      <fieldset disabled={busy || readOnly} className={styles.fields}>
        {doc.exercise && (
          <ExerciseFields
            content={doc.exercise}
            onChange={(exercise) => update({ exercise })}
          />
        )}
        {doc.questions && (
          <QuizFields
            questions={doc.questions}
            onChange={(questions) => update({ questions })}
          />
        )}
      </fieldset>
      {data && doc.exercise && (
        <div className={styles.explain}>
          Đã đạt {data.checked}/{doc.exercise.testCases.length} test của bản đã
          lưu.
          {state === "CHECKING" && (
            <p role="status">
              Kết quả tự cập nhật. Bạn có thể rời trang và mở lại bản soạn. Nếu
              chờ lâu, hãy nhờ Admin kiểm tra worker và kết nối Judge0.
            </p>
          )}
          {data.checkError && (
            <p role="alert">
              Test {data.checked + 1} · {data.checkError}
            </p>
          )}
        </div>
      )}
      {data?.events.length ? (
        <details>
          <summary>Lịch sử kiểm tra và duyệt</summary>
          {data.events.map((e) => (
            <p key={e.revision}>
              v{e.revision} · {states[e.state]} ·{" "}
              {new Date(e.createdAt).toLocaleString("vi-VN")} {e.comment}
            </p>
          ))}
        </details>
      ) : null}
      {mutate.isError && (
        <div role="alert" className="error-message">
          {getErrorMessage(mutate.error)}
          {data &&
            mutate.error instanceof ApiError &&
            mutate.error.status === 409 && (
              <button
                type="button"
                className="button button-secondary"
                onClick={reload}
              >
                Tải bản mới
              </button>
            )}
        </div>
      )}
      {!readOnly && (
        <div className={styles.actions}>
          <button
            type="submit"
            className="button button-secondary"
            disabled={!dirty || busy || !lesson}
          >
            Lưu bản nháp
          </button>
          {data && doc.exercise && (
            <button
              type="button"
              className="button button-secondary"
              disabled={busy || dirty}
              onClick={() => mutate.mutate("checks")}
            >
              Kiểm tra lời giải
            </button>
          )}
          {data && (
            <button
              type="button"
              className="button button-primary"
              disabled={
                busy || dirty || (!!doc.exercise && state !== "VERIFIED")
              }
              onClick={() => mutate.mutate("submissions")}
            >
              Gửi duyệt
            </button>
          )}
        </div>
      )}
      {admin && (state === "IN_REVIEW" || state === "APPROVED") && (
        <>
          <label className="form-field">
            Nhận xét kiểm duyệt
            <textarea
              className="input"
              rows={3}
              maxLength={1500}
              value={comment}
              onChange={(e) => {
                setComment(e.target.value);
                setDirty(!!e.target.value);
              }}
            />
          </label>
          <div className={styles.actions}>
            <button
              type="button"
              className="button button-secondary"
              disabled={!comment.trim() || busy}
              onClick={() => mutate.mutate("REQUEST_CHANGES")}
            >
              Yêu cầu sửa
            </button>
            {state === "IN_REVIEW" ? (
              <button
                type="button"
                className="button button-primary"
                disabled={busy}
                onClick={() => mutate.mutate("APPROVE")}
              >
                Phê duyệt
              </button>
            ) : (
              <button
                type="button"
                className="button button-primary"
                disabled={busy}
                onClick={() => {
                  if (
                    window.confirm(
                      kind === "QUIZ"
                        ? "Xuất bản phiên bản quiz mới? Kết quả cũ vẫn được lưu riêng."
                        : "Xuất bản bài tập và cố định bộ test?",
                    )
                  )
                    mutate.mutate("PUBLISH");
                }}
              >
                Xuất bản
              </button>
            )}
          </div>
        </>
      )}
    </form>
  );
}
