"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  NotebookPen,
  Plus,
  Save,
  Send,
} from "lucide-react";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
  type FormEvent,
  type Ref,
} from "react";
import { ErrorState, LoadingState } from "@/components/feedback";
import { Markdown } from "@/components/markdown";
import { PageNavigation } from "@/components/page-navigation";
import { AdminError } from "@/features/admin/admin-shared";
import { contentKinds } from "@/features/content/content-review";
import {
  courseDraftsPath,
  lessonDraftPath,
  reviewStatus,
  type AuthorCoursePage,
  type EditorialReviewPage,
  type LessonDraft,
  type LessonDraftPage,
} from "@/features/content/editorial-api";
import {
  LESSON_MARKDOWN_LIMIT,
  LESSON_TITLE_LIMIT,
  lessonMarkdownDownload,
  lessonTextError,
  type LessonText,
} from "@/features/content/lesson-markdown";
import { MarkdownFilePicker } from "@/features/content/markdown-file-picker";
import { ApiError, api } from "@/lib/api/client";
import { lessonPath } from "@/lib/catalog";
import { downloadText } from "@/lib/download-text";
import styles from "./author-workspace.module.css";

export type ServerLessonDeskHandle = {
  startNewDraft: () => void;
};

const draftTime = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

const statusTone: Record<LessonDraft["status"], string> = {
  DRAFT: "draft",
  IN_REVIEW: "review",
  CHANGES_REQUESTED: "changes",
  APPROVED: "approved",
  PUBLISHED: "published",
};

function suggestLessonSlug(title: string) {
  return title
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100)
    .replace(/-+$/g, "");
}

export function ServerLessonDesk({
  userId,
  deskRef,
  onDirtyChange,
  onSwitchToOffline,
}: {
  userId: number;
  deskRef?: Ref<ServerLessonDeskHandle>;
  onDirtyChange?: (dirty: boolean) => void;
  onSwitchToOffline?: () => void;
}) {
  const queryClient = useQueryClient();
  const [courseSelection, setCourseSelection] = useState<
    number | null | undefined
  >(undefined);
  const [coursePage, setCoursePage] = useState(0);
  const [draftPage, setDraftPage] = useState(0);
  const [selected, setSelected] = useState<number | null | undefined>(
    undefined,
  );
  const [message, setMessage] = useState("");
  const [dirty, setDirty] = useState(false);
  const [focusTitleCounter, setFocusTitleCounter] = useState(0);
  const [newFormReset, setNewFormReset] = useState(0);
  const courseSelectRef = useRef<HTMLSelectElement>(null);

  const courses = useQuery({
    queryKey: ["editorial", userId, "courses", coursePage],
    queryFn: ({ signal }) =>
      api.get<AuthorCoursePage>("/author/courses?page=" + coursePage, {
        signal,
      }),
  });

  const singleCourseId =
    courseSelection === undefined &&
    coursePage === 0 &&
    courses.data?.items.length === 1
      ? courses.data.items[0].courseId
      : undefined;
  const activeCourseId =
    courseSelection === null ? undefined : (courseSelection ?? singleCourseId);
  const course = courses.data?.items.find(
    (item) => item.courseId === activeCourseId,
  );

  const draftsPrefix = ["editorial", userId, "drafts", activeCourseId];
  const drafts = useQuery({
    queryKey: [...draftsPrefix, draftPage],
    queryFn: ({ signal }) =>
      api.get<LessonDraftPage>(
        courseDraftsPath(activeCourseId!) + "?page=" + draftPage,
        { signal },
      ),
    enabled: activeCourseId != null,
  });

  const draft = useQuery({
    queryKey: ["editorial", userId, "draft", selected],
    queryFn: ({ signal }) =>
      api.get<LessonDraft>(lessonDraftPath(selected!), { signal }),
    enabled: selected != null,
    refetchOnWindowFocus: false,
  });

  const reportDirty = useCallback(
    (nextDirty: boolean) => {
      setDirty(nextDirty);
      onDirtyChange?.(nextDirty);
    },
    [onDirtyChange],
  );

  function confirmDiscard() {
    if (!dirty) return true;
    return window.confirm(
      "Bạn có thay đổi chưa lưu. Bỏ các thay đổi này và chuyển sang mục khác?",
    );
  }

  function selectCourse(nextCourseId: number | undefined) {
    if (nextCourseId === activeCourseId) return;
    if (!confirmDiscard()) return;
    setCourseSelection(nextCourseId ?? null);
    setDraftPage(0);
    setSelected(undefined);
    setMessage("");
  }

  function chooseDraft(nextSelected: number | null | undefined) {
    if (nextSelected === selected) return;
    if (!confirmDiscard()) return;
    setSelected(nextSelected);
    setMessage("");
  }

  function openNewDraft(targetCourseId: number) {
    if (!confirmDiscard()) return;
    if (targetCourseId !== activeCourseId) {
      setCourseSelection(targetCourseId);
      setDraftPage(0);
    }
    if (selected === null && dirty) {
      setNewFormReset((count) => count + 1);
    }
    setSelected(null);
    setMessage("");
    setFocusTitleCounter((count) => count + 1);
  }

  useImperativeHandle(deskRef, () => ({
    startNewDraft() {
      const targetCourse = course ?? courses.data?.items[0];
      if (!targetCourse) {
        courseSelectRef.current?.focus({ preventScroll: true });
        return;
      }
      openNewDraft(targetCourse.courseId);
    },
  }));

  function saved(value: LessonDraft) {
    queryClient.setQueryData(["editorial", userId, "draft", value.id], value);
    setSelected(value.id);
    setMessage("Đã lưu bản nháp trên máy chủ.");
    void queryClient.invalidateQueries({ queryKey: draftsPrefix });
  }

  function sent() {
    setMessage("Đã gửi bản nháp cho quản trị viên duyệt.");
    void queryClient.invalidateQueries({ queryKey: ["editorial", userId] });
  }

  return (
    <section
      className={styles.workspace}
      aria-labelledby="server-lessons-title"
    >
      <aside className={styles.library}>
        <div className={styles.libraryHeading}>
          <BookOpen size={18} aria-hidden="true" />
          <h2 id="server-lessons-title">Khóa được giao</h2>
          {courses.data && <span>{courses.data.totalElements}</span>}
        </div>

        {courses.isPending ? (
          <LoadingState label="Đang tải khóa được giao…" />
        ) : courses.isError ? (
          <ErrorState
            error={courses.error}
            retry={() => void courses.refetch()}
          />
        ) : courses.data ? (
          <>
            {courses.data.items.length > 0 ? (
              <div className={styles.sidebarSection}>
                <label className="form-field">
                  <span>Khóa biên soạn</span>
                  <select
                    id="server-course-select"
                    name="courseId"
                    ref={courseSelectRef}
                    className="input"
                    value={activeCourseId ?? ""}
                    onChange={(event) =>
                      selectCourse(Number(event.target.value) || undefined)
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

                {course ? (
                  <p className={styles.courseMeta}>
                    Đường dẫn khóa: <code>/{course.slug}</code>
                  </p>
                ) : (
                  <ul
                    className={styles.courseQuickList}
                    aria-label="Chọn nhanh khóa được giao"
                  >
                    {courses.data.items.map((item) => (
                      <li key={item.courseId}>
                        <button
                          type="button"
                          onClick={() => selectCourse(item.courseId)}
                        >
                          <BookOpen size={15} aria-hidden="true" />
                          <span>
                            <strong>{item.title}</strong>
                            <small>/{item.slug}</small>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : (
              <div className={styles.emptySidebar}>
                <p>
                  Chưa có khóa được giao. Quản trị viên có thể phân công bằng ID
                  tài khoản của bạn tại trang quản trị khóa học.
                </p>
                <div className={styles.emptySidebarLinks}>
                  <Link className="text-link" href="/account">
                    Xem ID tài khoản
                  </Link>
                  {onSwitchToOffline && (
                    <button
                      type="button"
                      className="button button-secondary"
                      onClick={onSwitchToOffline}
                    >
                      Mở khu vực soạn ngoại tuyến
                    </button>
                  )}
                </div>
              </div>
            )}

            <PageNavigation
              {...courses.data}
              onPage={(next) => {
                if (!confirmDiscard()) return;
                setCoursePage(next);
                setCourseSelection(null);
                setDraftPage(0);
                setSelected(undefined);
                setMessage("");
              }}
            />

            {course && (
              <div className={styles.sidebarSection}>
                <div className={styles.draftSectionHeader}>
                  <h3>Bản nháp trên máy chủ</h3>
                  <div className={styles.draftHeaderActions}>
                    {drafts.data && (
                      <span className={styles.countPill}>
                        {drafts.data.totalElements}
                      </span>
                    )}
                    {course.canCreateLesson && (
                      <button
                        type="button"
                        className="button button-secondary"
                        onClick={() => openNewDraft(course.courseId)}
                      >
                        <Plus size={15} aria-hidden="true" /> Bài mới
                      </button>
                    )}
                  </div>
                </div>

                {drafts.isPending && (
                  <LoadingState label="Đang tải danh sách bản nháp…" />
                )}
                {drafts.isError && (
                  <ErrorState
                    error={drafts.error}
                    retry={() => void drafts.refetch()}
                  />
                )}
                {drafts.data && (
                  <>
                    <label className="form-field">
                      <span>Bản nháp trên máy chủ</span>
                      <select
                        id="server-draft-select"
                        name="draftId"
                        className="input"
                        value={selected === null ? "new" : (selected ?? "")}
                        onChange={({ target }) =>
                          chooseDraft(
                            target.value === "new"
                              ? null
                              : Number(target.value) || undefined,
                          )
                        }
                      >
                        <option value="">Chọn bản nháp</option>
                        <option value="new">Soạn bài học trên máy chủ</option>
                        {selected != null &&
                          !drafts.data.items.some(
                            ({ id }) => id === selected,
                          ) &&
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

                    {drafts.data.items.length === 0 ? (
                      <p className={styles.emptyLibrary}>
                        Chưa có bản nháp bài học nào trong khóa này. Chọn
                        &ldquo;Bài mới&rdquo; để bắt đầu soạn.
                      </p>
                    ) : (
                      <ul
                        className={styles.serverDraftList}
                        aria-label="Danh sách bản nháp trên máy chủ"
                      >
                        {drafts.data.items.map((item) => (
                          <li
                            key={item.id}
                            className={styles.serverDraftRow}
                            data-selected={selected === item.id || undefined}
                          >
                            <button
                              type="button"
                              className={styles.serverDraftButton}
                              aria-pressed={selected === item.id}
                              onClick={() => chooseDraft(item.id)}
                            >
                              <span className={styles.serverDraftTop}>
                                <strong>{item.title}</strong>
                                <span
                                  className={styles.serverStatusBadge}
                                  data-tone={statusTone[item.status]}
                                >
                                  {reviewStatus[item.status]}
                                </span>
                              </span>
                              <small>
                                /{item.slug} · Phiên bản {item.revision} ·{" "}
                                <time dateTime={item.updatedAt}>
                                  {draftTime.format(new Date(item.updatedAt))}
                                </time>
                              </small>
                            </button>
                            {item.status === "PUBLISHED" && (
                              <Link
                                className={styles.draftQuickLink}
                                href={lessonPath(item.courseSlug, item.slug)}
                                title="Mở bài học công khai"
                                aria-label={
                                  "Mở bài học công khai: " + item.title
                                }
                              >
                                <ExternalLink size={15} aria-hidden="true" />
                              </Link>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}

                    <PageNavigation
                      {...drafts.data}
                      onPage={(next) => {
                        if (!confirmDiscard()) return;
                        setDraftPage(next);
                        setSelected(undefined);
                        setMessage("");
                      }}
                    />
                  </>
                )}
              </div>
            )}
          </>
        ) : null}

        <Link className={styles.publicLink} href="/courses">
          <BookOpen size={16} aria-hidden="true" /> Xem nội dung đã xuất bản
        </Link>
      </aside>

      <div className={styles.editorColumn}>
        {!course ? (
          <div className={styles.editorEmpty}>
            <BookOpen size={24} aria-hidden="true" />
            <h2>Chọn một khóa học để bắt đầu biên tập</h2>
            <p>
              Chọn khóa học được phân công ở cột bên trái để mở danh sách bản
              nháp trên máy chủ hoặc tạo bài học mới gửi quản trị viên duyệt.
            </p>
          </div>
        ) : selected === undefined ? (
          <div className={styles.editorEmpty}>
            <NotebookPen size={24} aria-hidden="true" />
            <h2>Chọn bản nháp hoặc tạo bài học mới</h2>
            <p>
              Mỗi bài học trên máy chủ đi qua chu trình: Bản nháp → Gửi duyệt →
              Quản trị viên duyệt → Xuất bản công khai.
            </p>
            {course.canCreateLesson && (
              <button
                type="button"
                className="button button-primary"
                onClick={() => openNewDraft(course.courseId)}
              >
                <Plus size={17} aria-hidden="true" /> Soạn bài học trên máy chủ
              </button>
            )}
          </div>
        ) : draft.isError ? (
          <ErrorState error={draft.error} retry={() => void draft.refetch()} />
        ) : selected != null && draft.isPending ? (
          <div className={styles.editor}>
            <LoadingState label="Đang tải bản nháp…" />
          </div>
        ) : (
          (selected === null || draft.data) && (
            <>
              <DraftForm
                key={
                  draft.data
                    ? [
                        draft.data.id,
                        draft.data.revision,
                        draft.data.status,
                      ].join("-")
                    : `new-${course.courseId}-${newFormReset}`
                }
                draft={draft.data}
                courseId={course.courseId}
                userId={userId}
                focusTrigger={focusTitleCounter}
                saved={saved}
                sent={sent}
                reload={() => void draft.refetch()}
                onDirtyChange={reportDirty}
                onEdit={() => setMessage("")}
                statusMessage={message}
              />
              {selected != null && (
                <ReviewHistory draftId={selected} userId={userId} />
              )}
            </>
          )
        )}
      </div>
    </section>
  );
}

function DraftForm({
  draft,
  courseId,
  userId,
  focusTrigger,
  saved,
  sent,
  reload,
  onDirtyChange,
  onEdit,
  statusMessage,
}: {
  draft?: LessonDraft;
  courseId: number;
  userId: number;
  focusTrigger: number;
  saved: (value: LessonDraft) => void;
  sent: () => void;
  reload: () => void;
  onDirtyChange: (dirty: boolean) => void;
  onEdit: () => void;
  statusMessage: string;
}) {
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);
  const [title, setTitle] = useState(draft?.title ?? "");
  const [bodyMarkdown, setBody] = useState(draft?.bodyMarkdown ?? "");
  const [preview, setPreview] = useState(false);
  const [replacement, setReplacement] = useState<LessonText | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const titleInput = useRef<HTMLInputElement>(null);
  const bodyId = useId();
  const helpId = `${bodyId}-help`;
  const previewId = `${bodyId}-preview`;

  const history = useQuery({
    queryKey: ["editorial", userId, "history", draft?.id, 0],
    queryFn: ({ signal }) =>
      api.get<EditorialReviewPage>(
        lessonDraftPath(draft!.id) + "/reviews?page=0",
        { signal },
      ),
    enabled: draft?.status === "CHANGES_REQUESTED",
  });

  const latestFeedback = history.data?.items.find(
    (item) => item.status === "CHANGES_REQUESTED",
  );

  const save = useMutation({
    mutationFn: (nextSlug: string) =>
      draft
        ? api.put<LessonDraft>(lessonDraftPath(draft.id), {
            revision: draft.revision,
            title,
            bodyMarkdown,
          })
        : api.post<LessonDraft>(courseDraftsPath(courseId), {
            slug: nextSlug,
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
  const dirty = draft
    ? title !== draft.title || bodyMarkdown !== draft.bodyMarkdown
    : slug !== "" || title !== "" || bodyMarkdown !== "";
  const error = save.error ?? submit.error;
  const codePointCount = Array.from(bodyMarkdown).length;
  const overLimit = codePointCount > LESSON_MARKDOWN_LIMIT;

  useEffect(() => {
    onDirtyChange(dirty);
    return () => onDirtyChange(false);
  }, [dirty, onDirtyChange]);

  useEffect(() => {
    if (!dirty) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(() => {
    if (focusTrigger > 0) {
      titleInput.current?.focus({ preventScroll: false });
    }
  }, [focusTrigger]);

  function handleTitleChange(nextTitle: string) {
    setTitle(nextTitle);
    setLocalError(null);
    onEdit();
    if (!draft && !slugEdited) {
      setSlug(suggestLessonSlug(nextTitle));
    }
  }

  function applyImport(lesson: LessonText) {
    setBody(lesson.bodyMarkdown);
    if (!title.trim()) {
      setTitle(lesson.title);
      if (!draft && !slugEdited) {
        setSlug(suggestLessonSlug(lesson.title));
      }
    }
    setReplacement(null);
    setLocalError(null);
    onEdit();
  }

  function handleDownload() {
    const effectiveTitle = title.trim() || draft?.slug || "bai-hoc";
    const validation = lessonTextError({
      title: effectiveTitle,
      bodyMarkdown,
    });
    if (validation) {
      setLocalError(validation);
      return;
    }
    setLocalError(null);
    const file = lessonMarkdownDownload({
      title: effectiveTitle,
      bodyMarkdown,
    });
    downloadText(
      draft ? `${draft.slug}.md` : file.name,
      file.text,
      "text/markdown;charset=utf-8",
    );
  }

  function saveForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLocalError(null);
    save.mutate(slug.trim());
  }

  return (
    <form
      className={styles.editor}
      onSubmit={saveForm}
      aria-label="Soạn nội dung lưu trên máy chủ"
    >
      <div className={styles.editorHeading}>
        <div>
          <div className={styles.editorTitleRow}>
            <h2>
              {draft
                ? "Chỉnh sửa bản nháp trên máy chủ"
                : "Bài học mới trên máy chủ"}
            </h2>
            {draft && (
              <span
                className={styles.serverStatusBadge}
                data-tone={statusTone[draft.status]}
              >
                {reviewStatus[draft.status]}
              </span>
            )}
          </div>
          <p className={styles.editorSubtitle}>
            {draft ? (
              <>
                Đường dẫn: <code>/{draft.slug}</code> · Phiên bản{" "}
                {draft.revision} ·{" "}
                {dirty ? "Có thay đổi chưa lưu" : "Đã đồng bộ máy chủ"}
              </>
            ) : dirty ? (
              "Bản nháp mới chưa lưu lên máy chủ"
            ) : (
              "Tiêu đề sẽ tự gợi ý đường dẫn bài học. Bạn vẫn có thể sửa trước khi lưu."
            )}
          </p>
        </div>
        {editable && (
          <MarkdownFilePicker
            onImport={(lesson) => {
              if (bodyMarkdown.trim()) setReplacement(lesson);
              else applyImport(lesson);
            }}
          />
        )}
      </div>

      {draft && (
        <DraftStatusBanner
          draft={draft}
          latestComment={latestFeedback?.comment ?? null}
          latestRevision={latestFeedback?.revision}
          loadingFeedback={history.isPending}
        />
      )}

      <div className={styles.serverFormFields}>
        <label className="form-field">
          <span>Tiêu đề bản nháp trên máy chủ</span>
          <input
            id={`${bodyId}-title`}
            name="title"
            ref={titleInput}
            className="input"
            value={title}
            required
            maxLength={LESSON_TITLE_LIMIT}
            readOnly={!editable || busy}
            onChange={({ target }) => handleTitleChange(target.value)}
          />
        </label>

        {!draft && (
          <label className="form-field">
            <span>Đường dẫn bài mới</span>
            <input
              id={`${bodyId}-slug`}
              className={`input ${styles.slugInput}`}
              name="slug"
              value={slug}
              required
              maxLength={100}
              pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
              placeholder="vi-du-bai-hoc-dau-tien"
              autoCapitalize="none"
              spellCheck={false}
              readOnly={busy}
              onChange={({ target }) => {
                setSlug(target.value);
                setSlugEdited(target.value.length > 0);
                setLocalError(null);
                onEdit();
              }}
            />
            <small className="field-help">
              Dùng chữ thường không dấu, số và dấu gạch nối. Đường dẫn cố định
              sau khi lưu lên máy chủ.
            </small>
          </label>
        )}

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
              onClick={() => applyImport(replacement)}
            >
              Thay nội dung
            </button>
          </div>
        )}

        <div className={styles.editorToolbar}>
          <div
            className={styles.editModes}
            role="group"
            aria-label="Chế độ xem nội dung máy chủ"
          >
            <button
              type="button"
              aria-pressed={!preview}
              onClick={() => setPreview(false)}
            >
              <NotebookPen size={16} aria-hidden="true" /> Soạn Markdown
            </button>
            <button
              type="button"
              aria-pressed={preview}
              aria-expanded={preview}
              aria-controls={previewId}
              onClick={() => setPreview(true)}
            >
              <Eye size={16} aria-hidden="true" /> Xem trước Markdown
            </button>
          </div>
          {editable && !bodyMarkdown.trim() && (
            <button
              className="button button-secondary"
              type="button"
              disabled={busy}
              onClick={() => {
                setBody(contentKinds.LESSON.template);
                setLocalError(null);
                onEdit();
              }}
            >
              <FileText size={16} aria-hidden="true" /> Chèn mẫu bài học
            </button>
          )}
        </div>

        {preview ? (
          <section
            id={previewId}
            className={styles.preview}
            aria-label="Xem trước bài học trên máy chủ"
          >
            <h3>{title.trim() || "Tiêu đề bài học"}</h3>
            {bodyMarkdown.trim() ? (
              <Markdown allowImages={false}>{bodyMarkdown}</Markdown>
            ) : (
              <p className={styles.emptyPreview}>
                Nội dung Markdown sẽ hiển thị tại đây.
              </p>
            )}
          </section>
        ) : (
          <div className="form-field">
            <label htmlFor={bodyId}>Markdown trên máy chủ</label>
            <textarea
              id={bodyId}
              name="bodyMarkdown"
              className={`textarea ${styles.markdownInput}`}
              aria-describedby={helpId}
              aria-invalid={overLimit || undefined}
              rows={15}
              value={bodyMarkdown}
              required
              maxLength={LESSON_MARKDOWN_LIMIT}
              spellCheck={false}
              readOnly={!editable || busy}
              placeholder={
                "## Mục tiêu\n\nHọc viên sẽ làm được gì sau bài này?\n\n## Ví dụ\n\nThêm ví dụ minh họa và bài luyện tập ngắn."
              }
              onChange={({ target }) => {
                setBody(target.value);
                setLocalError(null);
                onEdit();
              }}
            />
            <div id={helpId} className={styles.markdownMeta}>
              <span>Hỗ trợ tiêu đề, danh sách, bảng, liên kết và khối mã.</span>
              <span
                className={styles.charCounter}
                data-over={overLimit || undefined}
              >
                {codePointCount.toLocaleString("vi-VN")} / 50.000
              </span>
            </div>
          </div>
        )}
      </div>

      {localError && (
        <p className="error-message" role="alert">
          {localError}
        </p>
      )}
      <AdminError error={error} />
      {statusMessage && (
        <p className={styles.notice} role="status">
          {statusMessage}
        </p>
      )}

      <div className={styles.editorActions}>
        {editable && dirty && (
          <button
            className="button button-secondary"
            type="button"
            disabled={busy}
            onClick={() => {
              setSlug("");
              setSlugEdited(false);
              setTitle(draft?.title ?? "");
              setBody(draft?.bodyMarkdown ?? "");
              setReplacement(null);
              setLocalError(null);
              save.reset();
              submit.reset();
            }}
          >
            Bỏ thay đổi
          </button>
        )}
        <button
          className="button button-secondary"
          type="button"
          disabled={!bodyMarkdown.trim()}
          onClick={handleDownload}
        >
          <Download size={16} aria-hidden="true" /> Tải tệp .md
        </button>

        <div className={styles.mainActions}>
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
          {editable && (
            <button
              className="button button-primary"
              disabled={busy || !dirty || overLimit}
              type="submit"
            >
              <Save size={16} aria-hidden="true" /> Lưu lên máy chủ
            </button>
          )}
          {draft?.status === "DRAFT" && (
            <button
              className="button button-secondary"
              type="button"
              disabled={busy || dirty}
              title={dirty ? "Lưu thay đổi trước khi gửi duyệt" : undefined}
              onClick={() => submit.mutate()}
            >
              <Send size={16} aria-hidden="true" /> Gửi duyệt bài học
            </button>
          )}
        </div>
      </div>
    </form>
  );
}

function DraftStatusBanner({
  draft,
  latestComment,
  latestRevision,
  loadingFeedback,
}: {
  draft: LessonDraft;
  latestComment: string | null;
  latestRevision?: number;
  loadingFeedback: boolean;
}) {
  if (draft.status === "CHANGES_REQUESTED") {
    return (
      <div
        className={styles.statusBanner}
        data-tone="changes"
        role="region"
        aria-label="Phản hồi từ quản trị viên"
      >
        <AlertTriangle size={18} aria-hidden="true" />
        <div className={styles.bannerBody}>
          <strong>
            Quản trị viên yêu cầu chỉnh sửa
            {latestRevision ? ` · Phiên bản ${latestRevision}` : ""}
          </strong>
          {loadingFeedback ? (
            <p>Đang tải nhận xét mới nhất từ quản trị viên…</p>
          ) : latestComment ? (
            <p className={styles.bannerFeedback}>{latestComment}</p>
          ) : (
            <p>
              Xem chi tiết trong lịch sử gửi duyệt bên dưới để biết nội dung cần
              bổ sung.
            </p>
          )}
          <small>
            Chỉnh sửa bài học, nhấn &ldquo;Lưu lên máy chủ&rdquo; rồi nhấn
            &ldquo;Gửi duyệt bài học&rdquo; để gửi lại.
          </small>
        </div>
      </div>
    );
  }

  if (draft.status === "IN_REVIEW") {
    return (
      <div className={styles.statusBanner} data-tone="review">
        <Clock size={18} aria-hidden="true" />
        <div className={styles.bannerBody}>
          <strong>Đang chờ quản trị viên duyệt</strong>
          <p>
            Phiên bản {draft.revision} đang ở chế độ chỉ đọc cho đến khi quản
            trị viên phê duyệt hoặc yêu cầu chỉnh sửa.
          </p>
        </div>
      </div>
    );
  }

  if (draft.status === "APPROVED") {
    return (
      <div className={styles.statusBanner} data-tone="approved">
        <CheckCircle2 size={18} aria-hidden="true" />
        <div className={styles.bannerBody}>
          <strong>Bản nháp đã được duyệt</strong>
          <p>
            Phiên bản {draft.revision} đã sẵn sàng để quản trị viên xuất bản.
            Biểu mẫu tạm khóa chỉnh sửa để giữ nguyên nội dung đã duyệt.
          </p>
        </div>
      </div>
    );
  }

  if (draft.status === "PUBLISHED") {
    return (
      <div className={styles.statusBanner} data-tone="published">
        <Globe size={18} aria-hidden="true" />
        <div className={styles.bannerBody}>
          <strong>Bài học đã xuất bản công khai</strong>
          <p>
            Nếu bạn chỉnh sửa và lưu, hệ thống sẽ tạo bản nháp mới ở trạng thái
            &ldquo;Bản nháp&rdquo; và giữ nguyên bài đang công khai cho đến khi
            phiên bản mới được xuất bản.
          </p>
          <Link
            className="text-link"
            href={lessonPath(draft.courseSlug, draft.slug)}
          >
            Mở bài học công khai <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        </div>
      </div>
    );
  }

  return null;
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
    <section
      className={styles.historyPanel}
      aria-labelledby="review-history-title"
    >
      <div className={styles.historyHeader}>
        <h3 id="review-history-title">Lịch sử gửi duyệt</h3>
        {history.data && (
          <span className={styles.countPill}>{history.data.totalElements}</span>
        )}
      </div>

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
            <ul className={styles.historyList}>
              {history.data.items.map((item) => (
                <li key={item.id} className={styles.historyItem}>
                  <div className={styles.historyTop}>
                    <strong>Phiên bản {item.revision}</strong>
                    <span
                      className={styles.serverStatusBadge}
                      data-tone={statusTone[item.status]}
                    >
                      {reviewStatus[item.status]}
                    </span>
                    <time dateTime={item.submittedAt}>
                      {draftTime.format(new Date(item.submittedAt))}
                    </time>
                  </div>
                  {item.comment && (
                    <p className={styles.historyComment}>
                      Nhận xét: {item.comment}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.emptyHistory}>
              Bài học chưa được gửi duyệt. Sau khi lưu bản nháp, nhấn &ldquo;Gửi
              duyệt bài học&rdquo; để chuyển quản trị viên kiểm tra.
            </p>
          )}
          <PageNavigation {...history.data} onPage={setPage} />
        </>
      )}
    </section>
  );
}
