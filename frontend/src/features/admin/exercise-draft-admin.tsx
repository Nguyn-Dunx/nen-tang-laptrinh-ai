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
import { blank, ExerciseFields } from "@/features/assessment/exercise-fields";
import { AdminError } from "./admin-shared";

type Schema = components["schemas"];
type ExerciseDraft = Schema["ExerciseDraft"];
type Content = Schema["ExerciseDraftContent"];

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
        <ExerciseFields content={content} onChange={setContent} />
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
