"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { ErrorState, LoadingState } from "@/components/feedback";
import { PageNavigation } from "@/components/page-navigation";
import { AdminError } from "@/features/admin/admin-shared";
import {
  courseDraftsPath,
  lessonDraftPath,
  reviewStatus,
  type AuthorCoursePage,
  type EditorialReviewPage,
  type LessonDraft,
  type LessonDraftPage,
} from "@/features/content/editorial-api";
import { ApiError, api } from "@/lib/api/client";

export function ServerLessonDesk({ userId }: { userId: number }) {
  const [courseId, setCourseId] = useState<number>();
  const [page, setPage] = useState(0);
  const courses = useQuery({
    queryKey: ["editorial", userId, "courses", page],
    queryFn: ({ signal }) =>
      api.get<AuthorCoursePage>("/author/courses?page=" + page, { signal }),
  });
  const course = courses.data?.items.find((item) => item.courseId === courseId);
  return (
    <section
      className="panel admin-form"
      aria-labelledby="server-lessons-title"
    >
      <h2 id="server-lessons-title">Bài học trong khóa được giao</h2>
      {courses.isPending ? (
        <LoadingState label="Đang tải khóa được giao…" />
      ) : null}
      {courses.isError ? (
        <ErrorState
          error={courses.error}
          retry={() => void courses.refetch()}
        />
      ) : null}
      {courses.data && (
        <>
          {courses.data.items.length ? (
            <label className="form-field">
              <span>Khóa biên soạn</span>
              <select
                className="input"
                value={courseId ?? ""}
                onChange={(event) =>
                  setCourseId(Number(event.target.value) || undefined)
                }
              >
                <option value="">Chọn khóa học</option>
                {courses.data.items.map((item) => (
                  <option key={item.courseId} value={item.courseId}>
                    {item.title}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <p>
              Chưa có khóa được giao. Quản trị viên có thể phân công tại trang
              khóa học.
            </p>
          )}
          <PageNavigation
            {...courses.data}
            onPage={(next) => {
              setPage(next);
              setCourseId(undefined);
            }}
          />
          {course && (
            <CourseDesk
              key={course.courseId}
              courseId={course.courseId}
              userId={userId}
            />
          )}
        </>
      )}
    </section>
  );
}

function CourseDesk({
  courseId,
  userId,
}: {
  courseId: number;
  userId: number;
}) {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<number | null>();
  const [page, setPage] = useState(0);
  const [message, setMessage] = useState("");
  const prefix = ["editorial", userId, "drafts", courseId];
  const draftKey = ["editorial", userId, "draft", selected];
  const drafts = useQuery({
    queryKey: [...prefix, page],
    queryFn: ({ signal }) =>
      api.get<LessonDraftPage>(courseDraftsPath(courseId) + "?page=" + page, {
        signal,
      }),
  });
  const draft = useQuery({
    queryKey: draftKey,
    queryFn: ({ signal }) =>
      api.get<LessonDraft>(lessonDraftPath(selected!), { signal }),
    enabled: selected != null,
    refetchOnWindowFocus: false,
  });
  function choose(value: number | null | undefined) {
    setSelected(value);
    setMessage("");
  }
  function saved(value: LessonDraft) {
    queryClient.setQueryData(["editorial", userId, "draft", value.id], value);
    setSelected(value.id);
    setMessage("Đã lưu bản nháp trên máy chủ.");
    void queryClient.invalidateQueries({ queryKey: prefix });
  }
  function sent() {
    setMessage("Đã gửi bản nháp cho quản trị viên duyệt.");
    void queryClient.invalidateQueries({ queryKey: ["editorial", userId] });
  }
  return (
    <div className="admin-stack">
      {drafts.isError && (
        <ErrorState error={drafts.error} retry={() => void drafts.refetch()} />
      )}
      {drafts.data && (
        <>
          <label className="form-field">
            <span>Bản nháp trên máy chủ</span>
            <select
              className="input"
              value={selected === null ? "new" : (selected ?? "")}
              onChange={({ target }) =>
                choose(
                  target.value === "new"
                    ? null
                    : Number(target.value) || undefined,
                )
              }
            >
              <option value="">Chọn bản nháp</option>
              <option value="new">Soạn bài học trên máy chủ</option>
              {selected != null &&
                !drafts.data.items.some(({ id }) => id === selected) &&
                draft.data && (
                  <option value={selected}>{draft.data.title}</option>
                )}
              {drafts.data.items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title} · {reviewStatus[item.status]}
                </option>
              ))}
            </select>
          </label>
          <PageNavigation
            {...drafts.data}
            onPage={(next) => {
              setPage(next);
              choose(undefined);
            }}
          />
        </>
      )}
      {draft.isError && (
        <ErrorState error={draft.error} retry={() => void draft.refetch()} />
      )}
      {selected != null && draft.isPending && (
        <LoadingState label="Đang tải bản nháp…" />
      )}
      {(selected === null || draft.data) && (
        <DraftForm
          key={
            draft.data
              ? [draft.data.id, draft.data.revision, draft.data.status].join(
                  "-",
                )
              : "new"
          }
          draft={draft.data}
          courseId={courseId}
          saved={saved}
          sent={sent}
          reload={() => void draft.refetch()}
        />
      )}
      {message && <p role="status">{message}</p>}
      {selected != null && <ReviewHistory draftId={selected} userId={userId} />}
    </div>
  );
}

function DraftForm({
  draft,
  courseId,
  saved,
  sent,
  reload,
}: {
  draft?: LessonDraft;
  courseId: number;
  saved: (value: LessonDraft) => void;
  sent: () => void;
  reload: () => void;
}) {
  const [title, setTitle] = useState(draft?.title ?? "");
  const [bodyMarkdown, setBody] = useState(draft?.bodyMarkdown ?? "");
  const save = useMutation({
    mutationFn: (slug: string) =>
      draft
        ? api.put<LessonDraft>(lessonDraftPath(draft.id), {
            revision: draft.revision,
            title,
            bodyMarkdown,
          })
        : api.post<LessonDraft>(courseDraftsPath(courseId), {
            slug,
            title,
            bodyMarkdown,
          }),
    onSuccess: saved,
  });
  const submit = useMutation({
    mutationFn: () =>
      api.post(lessonDraftPath(draft!.id) + "/review-submissions", {
        revision: draft!.revision,
      }),
    onSuccess: sent,
  });
  const busy = save.isPending || submit.isPending;
  const editable =
    draft?.status !== "IN_REVIEW" && draft?.status !== "APPROVED";
  const dirty = title !== draft?.title || bodyMarkdown !== draft?.bodyMarkdown;
  const error = save.error ?? submit.error;
  function saveForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    save.mutate(String(new FormData(event.currentTarget).get("slug") ?? ""));
  }
  return (
    <form
      className="admin-stack"
      onSubmit={saveForm}
      aria-label="Soạn nội dung lưu trên máy chủ"
    >
      {draft ? (
        <p>
          {reviewStatus[draft.status]} · Phiên bản {draft.revision}
        </p>
      ) : (
        <label className="form-field">
          <span>Đường dẫn bài mới</span>
          <input
            className="input"
            name="slug"
            required
            maxLength={100}
            pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
          />
        </label>
      )}
      <label className="form-field">
        <span>Tiêu đề bản nháp trên máy chủ</span>
        <input
          className="input"
          value={title}
          required
          maxLength={200}
          readOnly={!editable || busy}
          onChange={({ target }) => setTitle(target.value)}
        />
      </label>
      <label className="form-field">
        <span>Markdown trên máy chủ</span>
        <textarea
          className="input"
          rows={9}
          value={bodyMarkdown}
          required
          maxLength={50_000}
          readOnly={!editable || busy}
          onChange={({ target }) => setBody(target.value)}
        />
      </label>
      <AdminError error={error} />
      <div className="admin-markdown-actions">
        {editable && (
          <button
            className="button button-primary"
            disabled={busy || !dirty}
            type="submit"
          >
            Lưu lên máy chủ
          </button>
        )}
        {draft?.status === "DRAFT" && (
          <button
            className="button button-secondary"
            type="button"
            disabled={busy || dirty}
            onClick={() => submit.mutate()}
          >
            Gửi duyệt bài học
          </button>
        )}
        {error instanceof ApiError && error.status === 409 && (
          <button
            className="button button-secondary"
            type="button"
            onClick={() => {
              if (
                window.confirm(
                  "Tải bản mới từ máy chủ và bỏ các chỉnh sửa chưa lưu?",
                )
              ) {
                save.reset();
                submit.reset();
                reload();
              }
            }}
          >
            Tải phiên bản mới
          </button>
        )}
      </div>
    </form>
  );
}

function ReviewHistory({
  draftId,
  userId,
}: {
  draftId: number;
  userId: number;
}) {
  const [page, setPage] = useState(0);
  const history = useQuery({
    queryKey: ["editorial", userId, "history", draftId, page],
    queryFn: ({ signal }) =>
      api.get<EditorialReviewPage>(
        lessonDraftPath(draftId) + "/reviews?page=" + page,
        { signal },
      ),
  });
  return (
    <div>
      <h3>Lịch sử gửi duyệt</h3>
      {history.isPending && <LoadingState label="Đang tải lịch sử…" />}
      {history.isError && (
        <ErrorState
          error={history.error}
          retry={() => void history.refetch()}
        />
      )}
      {history.data && (
        <>
          {history.data.items.length ? (
            <ul>
              {history.data.items.map((item) => (
                <li key={item.id}>
                  Phiên bản {item.revision} · {reviewStatus[item.status]}
                  {item.comment && <p>{item.comment}</p>}
                </li>
              ))}
            </ul>
          ) : (
            <p>Bài học chưa được gửi duyệt.</p>
          )}
          <PageNavigation {...history.data} onPage={setPage} />
        </>
      )}
    </div>
  );
}
