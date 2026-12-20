"use client";

import {
  BookOpen,
  Download,
  Eye,
  FileText,
  HardDrive,
  LockKeyhole,
  NotebookPen,
  Plus,
  Save,
  Server,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  useSyncExternalStore,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent,
  type Ref,
} from "react";
import { ErrorState, LoadingState } from "@/components/feedback";
import { Markdown } from "@/components/markdown";
import { roleWorkspaces } from "@/features/auth/role-workspace";
import { authorDraftKey } from "@/features/auth/session-drafts";
import { useAuth } from "@/features/auth/use-auth";
import {
  contentKinds,
  isContentKind,
  parseReviewFeedback,
  type ReviewContent,
} from "@/features/content/content-review";
import {
  LESSON_MARKDOWN_LIMIT,
  LESSON_TITLE_LIMIT,
  lessonMarkdownDownload,
  lessonTextError,
} from "@/features/content/lesson-markdown";
import { MarkdownFilePicker } from "@/features/content/markdown-file-picker";
import { downloadText } from "@/lib/download-text";
import {
  ServerLessonDesk,
  type ServerLessonDeskHandle,
} from "./server-lesson-desk";
import styles from "./author-workspace.module.css";

type WorkspaceTab = "server" | "offline";
type EditableDraft = ReviewContent & { id: string | null };
type SavedDraft = ReviewContent & { id: string; savedAt: number };
type OfflineDeskHandle = {
  startNewDraft: () => void;
};

const BLANK: EditableDraft = {
  id: null,
  title: "",
  bodyMarkdown: "",
  kind: "LESSON",
  reference: "",
};
const DRAFT_LIMIT = 12;
const TAB_CHANGE_EVENT = "edusky:author-tab";
const draftTime = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

function readTabFromLocation(): WorkspaceTab {
  if (typeof window === "undefined") return "server";
  return new URLSearchParams(window.location.search).get("tab") === "offline"
    ? "offline"
    : "server";
}

function subscribeTab(listener: () => void) {
  window.addEventListener("popstate", listener);
  window.addEventListener(TAB_CHANGE_EVENT, listener);
  return () => {
    window.removeEventListener("popstate", listener);
    window.removeEventListener(TAB_CHANGE_EVENT, listener);
  };
}

function writeTabToLocation(tab: WorkspaceTab) {
  const url = new URL(window.location.href);
  if (tab === "offline") url.searchParams.set("tab", "offline");
  else url.searchParams.delete("tab");
  window.history.replaceState(
    window.history.state,
    "",
    url.pathname + url.search + url.hash,
  );
  window.dispatchEvent(new Event(TAB_CHANGE_EVENT));
}

function readDrafts(key: string): SavedDraft[] {
  try {
    const data: unknown = JSON.parse(sessionStorage.getItem(key) ?? "[]");
    if (!Array.isArray(data)) return [];
    return data
      .filter((entry): entry is SavedDraft =>
        Boolean(
          entry &&
          typeof entry.id === "string" &&
          typeof entry.title === "string" &&
          typeof entry.bodyMarkdown === "string" &&
          typeof entry.savedAt === "number" &&
          Number.isFinite(new Date(entry.savedAt).getTime()),
        ),
      )
      .slice(0, DRAFT_LIMIT)
      .map((entry) => ({
        ...entry,
        kind: isContentKind(entry.kind) ? entry.kind : "LESSON",
        reference:
          typeof entry.reference === "string"
            ? entry.reference.slice(0, 200)
            : "",
      }));
  } catch {
    return [];
  }
}

export function AuthorWorkspace() {
  const auth = useAuth();

  return (
    <main id="main-content" className={`page-container ${styles.page}`}>
      {auth.isPending ? (
        <LoadingState label="Đang mở bàn biên soạn…" />
      ) : auth.error ? (
        <ErrorState error={auth.error} retry={() => void auth.refetch()} />
      ) : !auth.user || auth.user.role === "LEARNER" ? (
        <section className={`panel ${styles.access}`}>
          <LockKeyhole size={26} aria-hidden="true" />
          <h1>Bàn biên soạn dành cho tác giả</h1>
          <p>
            {auth.user
              ? "Tài khoản hiện tại dùng không gian làm việc theo vai trò của bạn."
              : "Đăng nhập bằng tài khoản tác giả để mở bản thảo."}
          </p>
          <Link
            className="button button-primary"
            href={
              auth.user
                ? roleWorkspaces[auth.user.role].home
                : "/login?returnTo=%2Fauthor"
            }
          >
            {auth.user ? roleWorkspaces[auth.user.role].title : "Đăng nhập"}
          </Link>
        </section>
      ) : (
        <AuthorDesk
          key={auth.user.id}
          userId={auth.user.id}
          canPropose={auth.user.role === "AUTHOR"}
        />
      )}
    </main>
  );
}

function AuthorDesk({
  userId,
  canPropose,
}: {
  userId: number;
  canPropose: boolean;
}) {
  const activeTab = useSyncExternalStore(
    subscribeTab,
    readTabFromLocation,
    () => "server",
  );
  const [serverDirty, setServerDirty] = useState(false);
  const [offlineDirty, setOfflineDirty] = useState(false);
  const serverDeskRef = useRef<ServerLessonDeskHandle>(null);
  const offlineDeskRef = useRef<OfflineDeskHandle>(null);
  const serverTabRef = useRef<HTMLButtonElement>(null);
  const offlineTabRef = useRef<HTMLButtonElement>(null);

  const handleServerDirtyChange = useCallback((dirty: boolean) => {
    setServerDirty(dirty);
  }, []);

  const handleOfflineDirtyChange = useCallback((dirty: boolean) => {
    setOfflineDirty(dirty);
  }, []);

  function switchTab(next: WorkspaceTab) {
    if (next === activeTab) return;
    if (activeTab === "server" && serverDirty) {
      if (
        !window.confirm(
          "Bạn có thay đổi chưa lưu ở bài học trên máy chủ. Bỏ các thay đổi này và chuyển tab?",
        )
      ) {
        return;
      }
    }
    if (activeTab === "offline" && offlineDirty) {
      if (
        !window.confirm(
          "Bạn có thay đổi chưa lưu ở bản thảo ngoại tuyến. Bỏ các thay đổi này và chuyển tab?",
        )
      ) {
        return;
      }
    }
    writeTabToLocation(next);
  }

  function handleTabKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (
      event.key !== "ArrowLeft" &&
      event.key !== "ArrowRight" &&
      event.key !== "Home" &&
      event.key !== "End"
    ) {
      return;
    }
    event.preventDefault();
    const target: WorkspaceTab =
      event.key === "Home"
        ? "server"
        : event.key === "End"
          ? "offline"
          : activeTab === "server"
            ? "offline"
            : "server";
    switchTab(target);
    (target === "server" ? serverTabRef : offlineTabRef).current?.focus();
  }

  function handleNewAction() {
    if (activeTab === "server") {
      serverDeskRef.current?.startNewDraft();
    } else {
      offlineDeskRef.current?.startNewDraft();
    }
  }

  return (
    <>
      <header className={styles.heading}>
        <div>
          <h1>Bàn biên soạn</h1>
          <p>
            Biên tập bài học trong khóa được giao và gửi quản trị viên duyệt,
            hoặc chuyển sang tab ngoại tuyến để nháp trên trình duyệt.
          </p>
        </div>
        {canPropose && (
          <Link className="button button-secondary" href="/author/assessments">
            Bài tập & quiz
          </Link>
        )}
        <button
          className={`button button-primary ${styles.newButton}`}
          type="button"
          onClick={handleNewAction}
        >
          <Plus size={18} aria-hidden="true" /> Soạn bài mới
        </button>
      </header>

      <div
        className={styles.tabs}
        role="tablist"
        aria-label="Không gian biên soạn"
        onKeyDown={handleTabKeyDown}
      >
        <button
          ref={serverTabRef}
          id="author-tab-server"
          type="button"
          role="tab"
          aria-selected={activeTab === "server"}
          aria-controls="author-panel-server"
          tabIndex={activeTab === "server" ? 0 : -1}
          onClick={() => switchTab("server")}
        >
          <Server size={16} aria-hidden="true" /> Biên tập trên máy chủ
        </button>
        <button
          ref={offlineTabRef}
          id="author-tab-offline"
          type="button"
          role="tab"
          aria-selected={activeTab === "offline"}
          aria-controls="author-panel-offline"
          tabIndex={activeTab === "offline" ? 0 : -1}
          onClick={() => switchTab("offline")}
        >
          <HardDrive size={16} aria-hidden="true" /> Soạn ngoại tuyến &amp; Tệp
          gửi duyệt
        </button>
      </div>

      {activeTab === "server" ? (
        <div
          id="author-panel-server"
          className={styles.tabPanel}
          role="tabpanel"
          aria-labelledby="author-tab-server"
        >
          <ServerLessonDesk
            userId={userId}
            deskRef={serverDeskRef}
            onDirtyChange={handleServerDirtyChange}
            onSwitchToOffline={() => switchTab("offline")}
          />
        </div>
      ) : (
        <div
          id="author-panel-offline"
          className={styles.tabPanel}
          role="tabpanel"
          aria-labelledby="author-tab-offline"
        >
          <DraftDesk
            storageKey={authorDraftKey(userId)}
            deskRef={offlineDeskRef}
            onDirtyChange={handleOfflineDirtyChange}
          />
        </div>
      )}
    </>
  );
}

function DraftDesk({
  storageKey,
  deskRef,
  onDirtyChange,
}: {
  storageKey: string;
  deskRef?: Ref<OfflineDeskHandle>;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const [drafts, setDrafts] = useState(() => readDrafts(storageKey));
  const [draft, setDraft] = useState<EditableDraft>(drafts[0] ?? BLANK);
  const [preview, setPreview] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [feedback, setFeedback] =
    useState<ReturnType<typeof parseReviewFeedback>>();
  const [feedbackError, setFeedbackError] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const titleInput = useRef<HTMLInputElement>(null);
  const saved = drafts.find(({ id }) => id === draft.id);
  const dirty =
    draft.kind !== (saved?.kind ?? BLANK.kind) ||
    draft.reference !== (saved?.reference ?? "") ||
    draft.title !== (saved?.title ?? "") ||
    draft.bodyMarkdown !== (saved?.bodyMarkdown ?? "");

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

  function open(next: EditableDraft) {
    if (dirty) {
      setError(
        "Hãy lưu hoặc bỏ thay đổi đang soạn trước khi mở bản thảo khác.",
      );
      return;
    }
    setDraft(next);
    setPreview(false);
    setError(null);
    setNotice("");
    setDeleteOpen(false);
    titleInput.current?.focus({ preventScroll: true });
  }

  useImperativeHandle(deskRef, () => ({
    startNewDraft() {
      open(BLANK);
    },
  }));

  function persist(next: SavedDraft[]) {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(next));
      setDrafts(next);
      return true;
    } catch {
      setError(
        "Trình duyệt chưa lưu được bản thảo. Hãy tải tệp Markdown để giữ nội dung.",
      );
      return false;
    }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const invalid = lessonTextError(draft);
    setError(invalid);
    if (invalid) return;
    if (!saved && drafts.length >= DRAFT_LIMIT) {
      setError(
        "Tab này đã có 12 bản thảo. Tải về và xóa một bản cũ để lưu thêm.",
      );
      return;
    }
    const next = {
      ...draft,
      id: draft.id ?? crypto.randomUUID(),
      title: draft.title.trim(),
      bodyMarkdown: draft.bodyMarkdown,
      savedAt: Date.now(),
    };
    if (!persist([next, ...drafts.filter(({ id }) => id !== next.id)])) return;
    setDraft(next);
    setDeleteOpen(false);
    setNotice("Đã lưu bản thảo trong tab này.");
  }

  function removeDraft() {
    if (!saved || !persist(drafts.filter(({ id }) => id !== saved.id))) return;
    setDraft(BLANK);
    setPreview(false);
    setError(null);
    setDeleteOpen(false);
    setNotice("Đã xóa bản thảo khỏi tab này.");
    titleInput.current?.focus({ preventScroll: true });
  }

  function download(format: "markdown" | "review") {
    const invalid = lessonTextError(draft);
    setError(invalid);
    if (invalid) return;
    const { kind, title, bodyMarkdown, reference } = draft;
    const file = lessonMarkdownDownload(draft);
    if (format === "review") {
      const content = {
        kind,
        title: title.trim(),
        bodyMarkdown,
        reference: reference.trim(),
      };
      downloadText(
        file.name.replace(/\.md$/, ".review.json"),
        JSON.stringify(
          { format: "edusky-content-review-v1", content },
          null,
          2,
        ),
        "application/json",
      );
      setNotice(
        "Đã tải gói gửi duyệt. Chuyển tệp này cho quản trị viên để nhận phản hồi.",
      );
    } else {
      downloadText(file.name, file.text, "text/markdown;charset=utf-8");
      setNotice("Đã chuẩn bị tệp Markdown để tải về.");
    }
  }

  async function openFeedback(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      if (file.size > 512_000) throw new Error("Tệp phản hồi vượt quá 512 KB.");
      setFeedback(parseReviewFeedback(await file.text()));
      setFeedbackError("");
    } catch (reason) {
      setFeedbackError(
        reason instanceof Error ? reason.message : "Chưa mở được phản hồi.",
      );
    }
  }

  return (
    <>
      <div className={styles.offlineCallout}>
        <HardDrive size={18} aria-hidden="true" />
        <p>
          <strong>Khu vực ngoại tuyến (chỉ lưu trong tab trình duyệt):</strong>{" "}
          Dùng để nháp khóa học, bài blog, bài tập hoặc xuất gói{" "}
          <code>.review.json</code>. Bản thảo ở đây không gửi lên máy chủ và sẽ
          tự xóa khi đăng xuất.
        </p>
      </div>

      <section className={styles.feedback} aria-label="Phản hồi duyệt">
        <label className="button button-secondary">
          <FileText size={16} aria-hidden="true" /> Mở phản hồi duyệt
          <input
            id="review-feedback-file"
            name="feedbackFile"
            type="file"
            accept=".json,application/json"
            className="sr-only"
            aria-label="Tệp phản hồi duyệt"
            onChange={openFeedback}
          />
        </label>
        {feedbackError && (
          <p role="alert" className="error-message">
            {feedbackError}
          </p>
        )}
        {feedback && (
          <div className="panel">
            <h2>
              {feedback.decision === "APPROVE"
                ? "Đồng ý nội dung"
                : "Yêu cầu chỉnh sửa"}
            </h2>
            <p>
              <strong>{feedback.content.title}</strong>
            </p>
            {feedback.comment && <p>{feedback.comment}</p>}
            <button
              className="button button-secondary"
              type="button"
              onClick={() => open({ id: null, ...feedback.content })}
            >
              Mở bản đã được rà soát
            </button>
          </div>
        )}
      </section>

      <div className={styles.workspace}>
        <aside className={styles.library} aria-labelledby="draft-library-title">
          <div className={styles.libraryHeading}>
            <NotebookPen size={19} aria-hidden="true" />
            <h2 id="draft-library-title">Bản thảo đã lưu</h2>
            <span>{drafts.length}</span>
          </div>
          {drafts.length === 0 ? (
            <p className={styles.emptyLibrary}>
              Bài đã lưu sẽ xuất hiện ở đây để bạn có thể mở lại và tiếp tục
              soạn.
            </p>
          ) : (
            <ul className={styles.draftList}>
              {drafts.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-pressed={draft.id === item.id}
                    onClick={() => open(item)}
                  >
                    <FileText size={17} aria-hidden="true" />
                    <span>
                      <strong>{item.title}</strong>
                      <small>
                        {contentKinds[item.kind].label} ·{" "}
                        <time dateTime={new Date(item.savedAt).toISOString()}>
                          {draftTime.format(item.savedAt)}
                        </time>
                      </small>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className={styles.storageNote}>
            Bản thảo lưu trong tab và được xóa khi đăng xuất. Tải Markdown để
            giữ bản sao.
          </p>
          <Link className={styles.publicLink} href="/courses">
            <BookOpen size={16} aria-hidden="true" /> Xem nội dung đã xuất bản
          </Link>
        </aside>

        <form
          className={styles.editor}
          aria-labelledby="draft-editor-title"
          onSubmit={save}
        >
          <div className={styles.editorHeading}>
            <div>
              <h2 id="draft-editor-title">
                {saved ? "Chỉnh sửa bản thảo" : "Bản thảo mới"}
              </h2>
              <p>
                {dirty
                  ? "Có thay đổi chưa lưu"
                  : saved
                    ? "Đã lưu trong tab này"
                    : "Chưa lưu trong tab"}
              </p>
            </div>
            <MarkdownFilePicker
              onImport={(lesson) =>
                open({ ...BLANK, kind: draft.kind, ...lesson })
              }
            />
          </div>

          <div className={styles.metadata}>
            <label className="form-field">
              <span>Loại nội dung</span>
              <select
                id="draft-kind"
                name="kind"
                className="input"
                value={draft.kind}
                onChange={(event) => {
                  const kind = event.target.value;
                  if (isContentKind(kind)) setDraft({ ...draft, kind });
                }}
              >
                {Object.entries(contentKinds).map(([kind, { label }]) => (
                  <option key={kind} value={kind}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="form-field">
              <span>Khóa học hoặc bài liên quan (tùy chọn)</span>
              <input
                id="draft-reference"
                name="reference"
                className="input"
                maxLength={200}
                placeholder="Ví dụ: python-co-ban"
                value={draft.reference}
                onChange={(event) =>
                  setDraft({ ...draft, reference: event.target.value })
                }
              />
            </label>
          </div>
          <div className={`form-field ${styles.titleField}`}>
            <label htmlFor="draft-title">
              {draft.kind === "LESSON" ? "Tiêu đề bài học" : "Tiêu đề bản thảo"}
            </label>
            <input
              id="draft-title"
              name="title"
              ref={titleInput}
              className="input"
              value={draft.title}
              onChange={(event) => {
                setDraft({ ...draft, title: event.target.value });
                setNotice("");
              }}
              maxLength={LESSON_TITLE_LIMIT}
              required
            />
          </div>

          {!draft.bodyMarkdown && (
            <button
              className="button button-secondary button-small"
              type="button"
              onClick={() =>
                setDraft({
                  ...draft,
                  bodyMarkdown: contentKinds[draft.kind].template,
                })
              }
            >
              Chèn mẫu {contentKinds[draft.kind].label.toLowerCase()}
            </button>
          )}

          <div
            className={styles.editModes}
            role="group"
            aria-label="Chế độ biên soạn"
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
              onClick={() => setPreview(true)}
            >
              <Eye size={16} aria-hidden="true" /> Xem trước
            </button>
          </div>
          {preview ? (
            <section
              className={styles.preview}
              aria-label={
                draft.kind === "LESSON"
                  ? "Xem trước bài học"
                  : `Xem trước ${contentKinds[draft.kind].label.toLowerCase()}`
              }
            >
              <h3>
                {draft.title.trim() ||
                  (draft.kind === "LESSON"
                    ? "Tiêu đề bài học"
                    : `Tiêu đề ${contentKinds[draft.kind].label.toLowerCase()}`)}
              </h3>
              {draft.bodyMarkdown.trim() ? (
                <Markdown allowImages={false}>{draft.bodyMarkdown}</Markdown>
              ) : (
                <p className={styles.emptyPreview}>
                  Nội dung Markdown sẽ hiển thị tại đây.
                </p>
              )}
            </section>
          ) : (
            <div className="form-field">
              <label className="sr-only" htmlFor="draft-body">
                Nội dung Markdown
              </label>
              <textarea
                id="draft-body"
                name="bodyMarkdown"
                className={`textarea ${styles.markdownInput}`}
                aria-describedby="draft-markdown-help"
                value={draft.bodyMarkdown}
                onChange={(event) => {
                  setDraft({ ...draft, bodyMarkdown: event.target.value });
                  setNotice("");
                }}
                rows={15}
                spellCheck={false}
                maxLength={LESSON_MARKDOWN_LIMIT}
                placeholder={
                  "## Mục tiêu\n\nHọc viên sẽ làm được gì sau bài này?\n\n## Ví dụ\n\nThêm một ví dụ và bài luyện tập ngắn."
                }
              />
              <small id="draft-markdown-help">
                Hỗ trợ tiêu đề, danh sách và khối mã. Tối đa 50.000 ký tự.
              </small>
            </div>
          )}

          {error && (
            <p className="error-message" role="alert">
              {error}
            </p>
          )}
          <p className={styles.notice} role="status">
            {notice}
          </p>
          {deleteOpen ? (
            <div className={styles.confirmDelete}>
              <p>Xóa bản thảo này khỏi tab?</p>
              <button
                className="button button-secondary"
                type="button"
                onClick={() => setDeleteOpen(false)}
              >
                Giữ lại
              </button>
              <button
                className={`button button-secondary ${styles.danger}`}
                type="button"
                onClick={removeDraft}
              >
                Xóa bản thảo
              </button>
            </div>
          ) : (
            <div className={styles.editorActions}>
              {dirty && (
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => {
                    setDraft(saved ?? BLANK);
                    setError(null);
                    setNotice("");
                  }}
                >
                  Bỏ thay đổi
                </button>
              )}
              {saved && !dirty && (
                <button
                  className={`button button-secondary ${styles.danger}`}
                  type="button"
                  onClick={() => setDeleteOpen(true)}
                >
                  <Trash2 size={16} aria-hidden="true" /> Xóa
                </button>
              )}
              <div className={styles.mainActions}>
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => download("markdown")}
                >
                  <Download size={17} aria-hidden="true" /> Tải Markdown
                </button>
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => download("review")}
                >
                  <Download size={17} aria-hidden="true" /> Tải gói gửi duyệt
                </button>
                <button
                  className="button button-primary"
                  type="submit"
                  disabled={Boolean(saved) && !dirty}
                >
                  <Save size={17} aria-hidden="true" /> Lưu bản thảo
                </button>
              </div>
            </div>
          )}
        </form>
      </div>
    </>
  );
}
