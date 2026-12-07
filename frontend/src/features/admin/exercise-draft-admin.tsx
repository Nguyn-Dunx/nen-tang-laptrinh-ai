"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { LoadingState } from "@/components/feedback";
import { PageNavigation } from "@/components/page-navigation";
import { useAuth } from "@/features/auth/use-auth";
import { ApiError, api } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import { exercisePath } from "@/lib/catalog";
import { AdminError } from "./admin-shared";

type Schema = components["schemas"];
type ExerciseDraft = Schema["ExerciseDraft"];
type Content = Schema["ExerciseDraftContent"];

const blank: Content = {
  title: "",
  difficulty: "EASY",
  statementMarkdown: "",
  starterCode: "",
  referenceSolution: "",
  maxScore: 100,
  testCases: [],
};

export function ExerciseDraftAdmin({
  course,
  lesson,
  canPublish,
}: {
  course: string;
  lesson: string;
  canPublish: boolean;
}) {
  const { user } = useAuth();
  const client = useQueryClient();
  const [selected, setSelected] = useState<number | null>();
  const [page, setPage] = useState(0);
  const [notice, setNotice] = useState("");
  const path =
    "/admin/courses/" +
    encodeURIComponent(course) +
    "/lessons/" +
    encodeURIComponent(lesson) +
    "/exercise-drafts";
  const key = ["exercise-drafts", user?.id, course, lesson];
  const list = useQuery({
    queryKey: [...key, "list", page],
    queryFn: ({ signal }) =>
      api.get<Schema["ExerciseDraftPage"]>(path + "?page=" + page, { signal }),
    enabled: user?.role === "ADMIN",
  });
  const active = useQuery({
    queryKey: [...key, selected],
    queryFn: ({ signal }) =>
      api.get<ExerciseDraft>(path + "/" + selected, { signal }),
    enabled: user?.role === "ADMIN" && selected != null,
    refetchOnWindowFocus: false,
  });

  function change(draft: ExerciseDraft, published: boolean) {
    client.setQueryData([...key, draft.id], draft);
    setSelected(draft.id);
    setNotice(
      published
        ? "Đã phát hành bài tập và bộ test."
        : "Đã lưu bản nháp bài tập.",
    );
    void client.invalidateQueries({ queryKey: [...key, "list"] });
    if (published) {
      void client.invalidateQueries({
        queryKey: ["lesson-exercises", course, lesson],
      });
    }
  }

  return (
    <section
      className="panel admin-form"
      aria-labelledby="exercise-editor-title"
    >
      <h2 id="exercise-editor-title">Bài tập Python và test case</h2>
      {list.isPending && <LoadingState label="Đang tải bản nháp bài tập…" />}
      <AdminError error={list.error ?? active.error} />
      {list.data && (
        <>
          <label className="form-field">
            <span>Bản nháp bài tập</span>
            <select
              className="input"
              value={selected === null ? "new" : (selected ?? "")}
              onChange={({ target }) => {
                setSelected(
                  target.value === "new"
                    ? null
                    : Number(target.value) || undefined,
                );
                setNotice("");
              }}
            >
              <option value="">Chọn bài tập</option>
              <option value="new">Tạo bài tập mới</option>
              {selected != null &&
                active.data &&
                !list.data.items.some(({ id }) => selected === id) && (
                  <option value={selected}>{active.data.content.title}</option>
                )}
              {list.data.items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title} · {item.exerciseId ? "Đã phát hành" : "Bản nháp"}
                </option>
              ))}
            </select>
          </label>
          <PageNavigation
            {...list.data}
            onPage={(next) => {
              setPage(next);
              setSelected(undefined);
              setNotice("");
            }}
          />
        </>
      )}
      {selected != null && active.isPending && (
        <LoadingState label="Đang đọc bài tập…" />
      )}
      {notice && <p role="status">{notice}</p>}
      {active.data?.exerciseId && (
        <Link
          className="text-link"
          href={exercisePath(active.data.exerciseId, course, lesson)}
        >
          Mở bài tập đã phát hành
        </Link>
      )}
      {(selected === null || active.data) && (
        <ExerciseForm
          key={
            active.data
              ? [
                  active.data.id,
                  active.data.revision,
                  active.data.exerciseId,
                ].join("-")
              : "new"
          }
          initial={active.data}
          path={path}
          canPublish={canPublish}
          change={change}
          reload={() => void active.refetch()}
        />
      )}
    </section>
  );
}

function ExerciseForm({
  initial,
  path,
  canPublish,
  change,
  reload,
}: {
  initial?: ExerciseDraft;
  path: string;
  canPublish: boolean;
  change: (draft: ExerciseDraft, published: boolean) => void;
  reload: () => void;
}) {
  const [content, setContent] = useState(initial?.content ?? blank);
  const save = useMutation({
    mutationFn: (snapshot: Content) =>
      initial
        ? api.put<ExerciseDraft>(path + "/" + initial.id, {
            revision: initial.revision,
            content: snapshot,
          })
        : api.post<ExerciseDraft>(path, snapshot),
    onSuccess: (draft) => change(draft, false),
  });
  const publish = useMutation({
    mutationFn: () =>
      api.post<ExerciseDraft>(path + "/" + initial!.id + "/publication", {
        revision: initial!.revision,
      }),
    onSuccess: (draft) => change(draft, true),
  });
  const error = save.error ?? publish.error;
  const released = Boolean(initial?.exerciseId);
  const busy = save.isPending || publish.isPending;
  const dirty =
    !initial || JSON.stringify(initial.content) !== JSON.stringify(content);
  function set<K extends keyof Content>(key: K, value: Content[K]) {
    setContent((current) => ({ ...current, [key]: value }));
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    save.mutate(content);
  }

  return (
    <form
      className="admin-form"
      aria-label="Nội dung và test bài tập"
      onSubmit={submit}
    >
      {initial && (
        <p>
          {released ? "Đã phát hành" : "Bản nháp"} · Phiên bản{" "}
          {initial.revision}
        </p>
      )}
      <fieldset disabled={released || busy}>
        <label className="form-field">
          <span>Tiêu đề bài tập</span>
          <input
            className="input"
            value={content.title}
            required
            maxLength={200}
            onChange={({ target }) => set("title", target.value)}
          />
        </label>
        <label className="form-field">
          <span>Độ khó</span>
          <select
            className="input"
            value={content.difficulty}
            onChange={({ target }) =>
              set("difficulty", target.value as Content["difficulty"])
            }
          >
            <option value="EASY">Cơ bản</option>
            <option value="MEDIUM">Trung bình</option>
            <option value="HARD">Nâng cao</option>
          </select>
        </label>
        <label className="form-field">
          <span>Đề bài Markdown</span>
          <textarea
            className="input"
            rows={5}
            value={content.statementMarkdown}
            required
            maxLength={10000}
            onChange={({ target }) => set("statementMarkdown", target.value)}
          />
        </label>
        <label className="form-field">
          <span>Mã mẫu Python</span>
          <textarea
            className="input"
            rows={3}
            value={content.starterCode}
            maxLength={16000}
            onChange={({ target }) => set("starterCode", target.value)}
          />
        </label>
        <label className="form-field">
          <span>Lời giải riêng của tác giả</span>
          <textarea
            className="input"
            rows={4}
            value={content.referenceSolution ?? ""}
            maxLength={16000}
            onChange={({ target }) => set("referenceSolution", target.value)}
          />
        </label>
        <label className="form-field">
          <span>Điểm tối đa</span>
          <input
            className="input"
            type="number"
            min={1}
            max={1000}
            required
            value={Number.isNaN(content.maxScore) ? "" : content.maxScore}
            onChange={({ target }) => set("maxScore", target.valueAsNumber)}
          />
        </label>
        <TestCases
          items={content.testCases}
          change={(testCases) => set("testCases", testCases)}
        />
        {!released && (
          <div className="admin-markdown-actions">
            <button
              className="button button-primary"
              type="submit"
              disabled={!dirty || busy}
            >
              Lưu bản nháp bài tập
            </button>
            {initial && (
              <button
                className="button button-secondary"
                type="button"
                disabled={
                  !canPublish || dirty || !content.testCases.length || busy
                }
                onClick={() => {
                  if (
                    window.confirm(
                      "Phát hành bài tập với bộ test hiện tại? Dữ liệu chấm của bản này sẽ được cố định.",
                    )
                  )
                    publish.mutate();
                }}
              >
                Phát hành bài tập
              </button>
            )}
          </div>
        )}
      </fieldset>
      {!released && !canPublish && (
        <p>Xuất bản bài học trước khi phát hành bài tập.</p>
      )}
      <AdminError error={error} />
      {initial && error instanceof ApiError && error.status === 409 && (
        <button
          className="button button-secondary"
          type="button"
          onClick={() => {
            if (
              window.confirm("Tải bản trên máy chủ và bỏ chỉnh sửa chưa lưu?")
            ) {
              save.reset();
              publish.reset();
              reload();
            }
          }}
        >
          Tải lại bản nháp bài tập
        </button>
      )}
    </form>
  );
}

function TestCases({
  items,
  change,
}: {
  items: Content["testCases"];
  change: (items: Content["testCases"]) => void;
}) {
  function update(
    index: number,
    part: Partial<Schema["ExerciseDraftTestCase"]>,
  ) {
    change(
      items.map((item, current) =>
        current === index ? { ...item, ...part } : item,
      ),
    );
  }
  return (
    <>
      {items.map((item, index) => (
        <fieldset key={index}>
          <legend>Test case {index + 1}</legend>
          <label className="form-field">
            <span>Đầu vào test {index + 1}</span>
            <textarea
              className="input"
              rows={2}
              value={item.stdin}
              maxLength={4096}
              onChange={({ target }) => update(index, { stdin: target.value })}
            />
          </label>
          <label className="form-field">
            <span>Đầu ra mong đợi test {index + 1}</span>
            <textarea
              className="input"
              rows={2}
              value={item.expectedOutput}
              maxLength={4096}
              onChange={({ target }) =>
                update(index, { expectedOutput: target.value })
              }
            />
          </label>
          <label className="form-field">
            <span>Trọng số test {index + 1}</span>
            <input
              className="input"
              type="number"
              min={1}
              max={100}
              required
              value={Number.isNaN(item.weight) ? "" : item.weight}
              onChange={({ target }) =>
                update(index, { weight: target.valueAsNumber })
              }
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={item.public}
              onChange={({ target }) =>
                update(index, { public: target.checked })
              }
            />{" "}
            Công khai test {index + 1}
          </label>
          <button
            className="button button-secondary"
            type="button"
            onClick={() =>
              change(items.filter((_, current) => current !== index))
            }
          >
            Xóa test {index + 1}
          </button>
        </fieldset>
      ))}
      <button
        className="button button-secondary"
        type="button"
        disabled={items.length >= 20}
        onClick={() =>
          change([
            ...items,
            { stdin: "", expectedOutput: "", public: false, weight: 1 },
          ])
        }
      >
        Thêm test case
      </button>
    </>
  );
}
