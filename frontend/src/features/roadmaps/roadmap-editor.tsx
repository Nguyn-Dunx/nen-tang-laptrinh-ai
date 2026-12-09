"use client";

import {
  useQueries,
  useQuery,
  type UseQueryResult,
} from "@tanstack/react-query";
import { AlertTriangle, Download, Plus, Trash2, Upload } from "lucide-react";
import { useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { useAuth } from "@/features/auth/use-auth";
import { downloadText } from "@/lib/download-text";
import {
  fetchAdminCourseDetail,
  fetchAdminExercises,
  fetchAllAdminCourses,
  type AdminCourseDetail,
  type AdminCourseItem,
  type AdminExerciseItem,
  type RoadmapResourceType,
} from "./learning-path-api";
import { roadmapExample } from "./roadmap-example";
import { RoadmapGraph } from "./roadmap-graph";
import { PlacementEditor } from "./placement-editor";
import { SharedRoadmapControls } from "./shared-roadmap-controls";
import {
  edgeError,
  MAX_DURATION_MINUTES,
  MAX_NODES,
  moveNode,
  newRoadmap,
  parseRoadmap,
  roadmapLevels,
  validCourseSlug,
  type RoadmapDraft,
  type RoadmapLevel,
  type RoadmapNode,
} from "./roadmap-model";
import styles from "./roadmap.module.css";

const difficultyLabels: Record<string, string> = {
  EASY: "Cơ bản",
  MEDIUM: "Trung bình",
  HARD: "Nâng cao",
};

function formatDifficulty(difficulty: string) {
  return difficultyLabels[difficulty.toUpperCase()] ?? difficulty;
}

function resolveNodePublished(
  node: RoadmapNode,
  lookup: {
    coursesBySlug: ReadonlyMap<string, AdminCourseItem>;
    coursesLoaded: boolean;
    courseDetailsBySlug: ReadonlyMap<string, AdminCourseDetail>;
    exercisesById: ReadonlyMap<number, AdminExerciseItem>;
    exercisesLoaded: boolean;
  },
): boolean | undefined {
  if (node.exerciseId != null) {
    const exercise = lookup.exercisesById.get(node.exerciseId);
    if (exercise) return exercise.published;
    return lookup.exercisesLoaded ? false : undefined;
  }
  if (node.courseSlug && node.lessonSlug) {
    const course = lookup.coursesBySlug.get(node.courseSlug);
    if (course && !course.publishedAt) return false;
    const detail = lookup.courseDetailsBySlug.get(node.courseSlug);
    if (detail) {
      const lesson = detail.lessons.find(
        (item) => item.slug === node.lessonSlug,
      );
      return lesson
        ? Boolean(detail.publishedAt) && Boolean(lesson.publishedAt)
        : false;
    }
    return lookup.coursesLoaded && !course ? false : undefined;
  }
  if (node.courseSlug) {
    const course = lookup.coursesBySlug.get(node.courseSlug);
    if (course) return Boolean(course.publishedAt);
    return lookup.coursesLoaded ? false : undefined;
  }
  return undefined;
}

function describeSelectedResource({
  resourceType,
  effectiveCourseSlug,
  effectiveLessonSlug,
  pickerExerciseId,
  pickerTouched,
  isServerUnavailable,
  selectedCourse,
  selectedLesson,
  selectedExercise,
  coursesLoaded,
  courseDetailLoaded,
  courseDetailPublishedAt,
  lessonExercisesLoaded,
  allExercisesSuccess,
}: {
  resourceType: RoadmapResourceType;
  effectiveCourseSlug: string;
  effectiveLessonSlug: string;
  pickerExerciseId: number | undefined;
  pickerTouched: boolean;
  isServerUnavailable: boolean;
  selectedCourse: AdminCourseItem | undefined;
  selectedLesson: AdminCourseDetail["lessons"][number] | undefined;
  selectedExercise: AdminExerciseItem | undefined;
  coursesLoaded: boolean;
  courseDetailLoaded: boolean;
  courseDetailPublishedAt: string | null | undefined;
  lessonExercisesLoaded: boolean;
  allExercisesSuccess: boolean;
}): {
  resourceBadge: { published: boolean; summary: string } | null;
  warningMessage: string;
} {
  let resourceBadge: { published: boolean; summary: string } | null = null;
  let warningMessage = "";

  if (resourceType === "COURSE" && effectiveCourseSlug) {
    if (selectedCourse) {
      const published = Boolean(selectedCourse.publishedAt);
      resourceBadge = { published, summary: `/${selectedCourse.slug}` };
      if (!published) {
        warningMessage =
          "Khóa học này đang ở trạng thái Bản nháp. Bạn vẫn có thể lưu bản nháp lộ trình, nhưng cần xuất bản khóa học trước khi xuất bản lộ trình.";
      }
    } else if (coursesLoaded) {
      warningMessage = `Không tìm thấy khóa học /${effectiveCourseSlug} trong danh sách quản trị.`;
    }
  } else if (
    resourceType === "LESSON" &&
    effectiveCourseSlug &&
    effectiveLessonSlug
  ) {
    if (selectedLesson) {
      const coursePublished = Boolean(
        courseDetailPublishedAt ?? selectedCourse?.publishedAt,
      );
      const lessonPublished = Boolean(selectedLesson.publishedAt);
      const published = coursePublished && lessonPublished;
      resourceBadge = {
        published,
        summary: `/${effectiveCourseSlug}/${selectedLesson.slug}`,
      };
      if (!coursePublished) {
        warningMessage =
          "Khóa học chứa bài học này đang ở trạng thái Bản nháp. Cần xuất bản cả khóa học và bài học trước khi xuất bản lộ trình.";
      } else if (!lessonPublished) {
        warningMessage =
          "Bài học này đang ở trạng thái Bản nháp. Bạn vẫn có thể lưu bản nháp lộ trình, nhưng cần xuất bản bài học trước khi xuất bản lộ trình.";
      }
    } else if (courseDetailLoaded) {
      warningMessage = `Không tìm thấy bài học /${effectiveLessonSlug} trong khóa /${effectiveCourseSlug}.`;
    } else if (selectedCourse && !selectedCourse.publishedAt) {
      warningMessage =
        "Khóa học chứa bài học này đang ở trạng thái Bản nháp. Cần xuất bản cả khóa học và bài học trước khi xuất bản lộ trình.";
    }
  } else if (resourceType === "EXERCISE" && pickerExerciseId) {
    if (selectedExercise) {
      resourceBadge = {
        published: selectedExercise.published,
        summary: `/${selectedExercise.courseSlug}/${selectedExercise.lessonSlug} · ${selectedExercise.title}`,
      };
      if (!selectedExercise.published) {
        warningMessage =
          "Bài tập này thuộc khóa học hoặc bài học chưa xuất bản. Bạn vẫn có thể lưu bản nháp lộ trình, nhưng cần xuất bản khóa học và bài học trước khi xuất bản lộ trình.";
      }
    } else if (
      lessonExercisesLoaded ||
      (!pickerTouched && allExercisesSuccess)
    ) {
      warningMessage = `Không tìm thấy bài tập #${pickerExerciseId} trên máy chủ.`;
    }
  }

  if (!warningMessage && !pickerTouched && isServerUnavailable) {
    warningMessage =
      "Tài nguyên gắn với nút này chưa xuất bản hoặc chưa khả dụng trên máy chủ. Bạn vẫn có thể lưu bản nháp, nhưng cần xuất bản hoặc chọn tài nguyên khác trước khi xuất bản lộ trình.";
  }

  return { resourceBadge, warningMessage };
}

function buildValidatedNode({
  selected,
  title,
  description,
  durationInput,
  resourceType,
  effectiveCourseSlug,
  effectiveLessonSlug,
  pickerExerciseId,
}: {
  selected: RoadmapNode;
  title: string;
  description: string;
  durationInput: string;
  resourceType: RoadmapResourceType;
  effectiveCourseSlug: string;
  effectiveLessonSlug: string;
  pickerExerciseId: number | undefined;
}): { node: RoadmapNode } | { error: string } {
  const trimmedTitle = title.trim();
  const trimmedDescription = description.trim();
  const trimmedDuration = durationInput.trim();

  if (!trimmedTitle || trimmedTitle.length > 200) {
    return { error: "Nhập tên nút hợp lệ (tối đa 200 ký tự)." };
  }
  if (trimmedDescription.length > 600) {
    return { error: "Mô tả nút tối đa 600 ký tự." };
  }

  let durationMinutes: number | undefined;
  if (trimmedDuration !== "") {
    const parsed = Number(trimmedDuration);
    if (
      !Number.isSafeInteger(parsed) ||
      parsed < 1 ||
      parsed > MAX_DURATION_MINUTES
    ) {
      return {
        error: `Thời lượng dự kiến phải là số nguyên từ 1 đến ${MAX_DURATION_MINUTES} phút.`,
      };
    }
    durationMinutes = parsed;
  }

  let courseSlug = "";
  let lessonSlug: string | undefined;
  let exerciseId: number | undefined;

  if (resourceType === "COURSE") {
    if (effectiveCourseSlug && !validCourseSlug.test(effectiveCourseSlug)) {
      return { error: "Đường dẫn khóa học không hợp lệ." };
    }
    courseSlug = effectiveCourseSlug;
  } else if (resourceType === "LESSON") {
    if (
      !effectiveCourseSlug ||
      !effectiveLessonSlug ||
      !validCourseSlug.test(effectiveCourseSlug) ||
      !validCourseSlug.test(effectiveLessonSlug)
    ) {
      return { error: "Chọn đầy đủ khóa học và bài học cho nút này." };
    }
    courseSlug = effectiveCourseSlug;
    lessonSlug = effectiveLessonSlug;
  } else {
    if (
      !pickerExerciseId ||
      !Number.isSafeInteger(pickerExerciseId) ||
      pickerExerciseId < 1
    ) {
      return { error: "Chọn bài tập Python cho nút này." };
    }
    exerciseId = pickerExerciseId;
  }

  return {
    node: {
      id: selected.id,
      level: selected.level,
      title: trimmedTitle,
      description: trimmedDescription,
      courseSlug,
      ...(lessonSlug ? { lessonSlug } : {}),
      ...(exerciseId ? { exerciseId } : {}),
      ...(durationMinutes !== undefined ? { durationMinutes } : {}),
      ...(selected.x !== undefined ? { x: selected.x } : {}),
      ...(selected.y !== undefined ? { y: selected.y } : {}),
    },
  };
}

function PickerRetryError({
  message,
  onRetry,
  retryLabel = "Tải lại",
}: {
  message: string;
  onRetry: () => void;
  retryLabel?: string;
}) {
  return (
    <div className={styles.pickerStatusRow}>
      <span className="error-message">{message}</span>
      <button
        className="button button-secondary"
        type="button"
        onClick={onRetry}
      >
        {retryLabel}
      </button>
    </div>
  );
}

function loadDraft(key: string) {
  try {
    const stored = sessionStorage.getItem(key);
    return stored ? parseRoadmap(stored) : newRoadmap;
  } catch {
    return newRoadmap;
  }
}

export function RoadmapEditor() {
  const { user } = useAuth();
  if (user?.role !== "ADMIN") return null;
  const storageKey = `edusky:roadmap-draft:v1:${user.id}`;
  return <Editor key={storageKey} storageKey={storageKey} userId={user.id} />;
}

function Editor({
  storageKey,
  userId,
}: {
  storageKey: string;
  userId: number;
}) {
  const [draft, setDraft] = useState(() => loadDraft(storageKey));
  const [newGraph, setNewGraph] = useState(0);
  const [selectedId, setSelectedId] = useState<string>();
  const [destination, setDestination] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [serverUnavailableIds, setServerUnavailableIds] = useState<string[]>(
    [],
  );

  const selected = draft.nodes.find((node) => node.id === selectedId);
  const peers = draft.nodes.filter((node) => node.level === selected?.level);
  const index = peers.findIndex((node) => node.id === selectedId);

  const coursesQuery = useQuery({
    queryKey: ["roadmap-admin", userId, "courses"],
    queryFn: ({ signal }) => fetchAllAdminCourses(signal),
  });

  const lessonCourseSlugs = useMemo(
    () =>
      Array.from(
        new Set(
          draft.nodes
            .filter(
              (node) =>
                node.exerciseId == null && node.courseSlug && node.lessonSlug,
            )
            .map((node) => node.courseSlug),
        ),
      ).sort(),
    [draft.nodes],
  );

  const lessonCourseQueries = useQueries({
    queries: lessonCourseSlugs.map((courseSlug) => ({
      queryKey: ["roadmap-admin", userId, "course", courseSlug],
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        fetchAdminCourseDetail(courseSlug, signal),
    })),
  });

  const hasExerciseNodes = draft.nodes.some((node) => node.exerciseId != null);
  const allExercisesQuery = useQuery({
    queryKey: ["roadmap-admin", userId, "all-exercises"],
    queryFn: ({ signal }) => fetchAdminExercises({ signal }),
    enabled: hasExerciseNodes,
  });

  const coursesBySlug = useMemo(
    () =>
      new Map((coursesQuery.data ?? []).map((course) => [course.slug, course])),
    [coursesQuery.data],
  );

  const courseDetailsBySlug = useMemo(() => {
    const map = new Map<string, AdminCourseDetail>();
    for (const query of lessonCourseQueries) {
      if (query.data) map.set(query.data.slug, query.data);
    }
    return map;
  }, [lessonCourseQueries]);

  const exercisesById = useMemo(
    () =>
      new Map(
        (allExercisesQuery.data ?? []).map((exercise) => [
          exercise.id,
          exercise,
        ]),
      ),
    [allExercisesQuery.data],
  );

  const serverUnavailableSet = useMemo(
    () => new Set(serverUnavailableIds),
    [serverUnavailableIds],
  );

  const unavailableNodes = useMemo(() => {
    const ids = new Set<string>();
    for (const node of draft.nodes) {
      const livePublished = resolveNodePublished(node, {
        coursesBySlug,
        coursesLoaded: coursesQuery.isSuccess,
        courseDetailsBySlug,
        exercisesById,
        exercisesLoaded: allExercisesQuery.isSuccess,
      });
      if (livePublished === false) {
        ids.add(node.id);
      } else if (
        livePublished === undefined &&
        serverUnavailableSet.has(node.id)
      ) {
        ids.add(node.id);
      }
    }
    return ids;
  }, [
    allExercisesQuery.isSuccess,
    courseDetailsBySlug,
    coursesBySlug,
    coursesQuery.isSuccess,
    draft.nodes,
    exercisesById,
    serverUnavailableSet,
  ]);

  function update(next: RoadmapDraft, message = "") {
    setDraft(next);
    setNotice(message);
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(next));
      setError("");
    } catch {
      setError("Tab chưa lưu được. Tải JSON để giữ bản sao.");
    }
  }

  function select(id: string | undefined) {
    setSelectedId(id);
    setDestination("");
    setError("");
  }

  function replace(next: RoadmapDraft) {
    if (
      (draft.nodes.length || draft.title.trim()) &&
      !window.confirm(
        "Thay sơ đồ hiện tại? Hãy tải JSON trước nếu cần giữ lại.",
      )
    )
      return;
    if (next === newRoadmap) setNewGraph((previous) => previous + 1);
    setServerUnavailableIds([]);
    select(next.nodes[0]?.id);
    update(
      next,
      next.nodes.length ? "Đã mở sơ đồ trong tab này." : "Đã mở bản nháp mới.",
    );
  }

  async function importFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      if (file.size > 1_000_000) throw new Error("Tệp Roadmap vượt quá 1 MB.");
      replace(parseRoadmap(await file.text()));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Chưa đọc được tệp.");
    }
  }

  function addNode() {
    if (draft.nodes.length >= MAX_NODES) return;
    const node: RoadmapNode = {
      id: crypto.randomUUID(),
      level: selected?.level ?? roadmapLevels[0],
      title: "Nút mới",
      description: "",
      courseSlug: "",
    };
    update({ ...draft, nodes: [...draft.nodes, node] }, "Đã thêm nút.");
    select(node.id);
  }

  function saveNode(nextNode: RoadmapNode) {
    setServerUnavailableIds((previous) =>
      previous.filter((id) => id !== nextNode.id),
    );
    const nodes = draft.nodes.map((node) =>
      node.id === nextNode.id ? nextNode : node,
    );
    update({ ...draft, nodes }, "Đã lưu thông tin nút.");
  }

  function connect() {
    if (!selected) return;
    const edge = { from: selected.id, to: destination };
    const problem = edgeError(draft, edge);
    if (problem) {
      setError(problem);
      return;
    }
    update({ ...draft, edges: [...draft.edges, edge] }, "Đã nối hai nút.");
    setDestination("");
  }

  return (
    <div className={styles.page}>
      <header className={styles.headline}>
        <h1>Trình dựng lộ trình</h1>
        <p>
          Chỉnh sửa sơ đồ trong tab. Lưu bản nháp trên máy chủ trước khi xuất
          bản.
        </p>
      </header>
      <div className={styles.form}>
        <label className="form-field">
          <span>Tên lộ trình</span>
          <input
            className="input"
            maxLength={200}
            value={draft.title}
            onChange={(event) =>
              update({ ...draft, title: event.target.value })
            }
          />
        </label>
        <label className="form-field">
          <span>Mô tả lộ trình</span>
          <textarea
            className="input"
            rows={2}
            maxLength={1000}
            value={draft.description ?? ""}
            onChange={({ target }) =>
              update({ ...draft, description: target.value })
            }
          />
        </label>
        <div className={styles.actions}>
          <button
            className="button button-primary"
            type="button"
            onClick={addNode}
            disabled={draft.nodes.length >= MAX_NODES}
          >
            <Plus size={17} aria-hidden="true" /> Thêm nút
          </button>
          <button
            className="button button-secondary"
            type="button"
            onClick={() => replace(newRoadmap)}
          >
            Lộ trình mới
          </button>
          <button
            className="button button-secondary"
            type="button"
            onClick={() => replace(roadmapExample)}
          >
            Dùng sơ đồ mẫu
          </button>
          <label className={`button button-secondary ${styles.upload}`}>
            <Upload size={16} aria-hidden="true" /> Nhập JSON
            <input
              className="sr-only"
              type="file"
              accept=".json,application/json"
              aria-label="Tệp Roadmap JSON"
              onChange={importFile}
            />
          </label>
          <button
            className="button button-secondary"
            type="button"
            disabled={!draft.title.trim() || !draft.nodes.length}
            onClick={() =>
              downloadText(
                "edusky-roadmap.json",
                JSON.stringify(draft, null, 2),
                "application/json",
              )
            }
          >
            <Download size={16} aria-hidden="true" /> Tải JSON
          </button>
        </div>
      </div>
      <SharedRoadmapControls
        key={newGraph}
        draft={draft}
        apply={update}
        onUnavailableChange={setServerUnavailableIds}
        userId={userId}
      />
      <div className={styles.notice}>
        <p className="muted">
          Kéo nút bằng tay nắm. Bạn cũng có thể đổi cấp và vị trí trong bảng
          chỉnh sửa.
        </p>
        {notice && <p role="status">{notice}</p>}
        {error && (
          <p className="error-message" role="alert">
            {error}
          </p>
        )}
      </div>
      <div className={styles.layout}>
        <RoadmapGraph
          draft={draft}
          selection={selected?.id}
          onSelect={select}
          unavailableNodes={unavailableNodes}
          onMove={(id, level, before) => {
            select(id);
            update(moveNode(draft, id, level, before), "Đã cập nhật vị trí.");
          }}
        />
        <aside className={styles.inspector} aria-label="Chỉnh sửa nút">
          {selected ? (
            <>
              <NodeInspector
                key={[
                  selected.id,
                  selected.title,
                  selected.description,
                  selected.courseSlug,
                  selected.lessonSlug ?? "",
                  selected.exerciseId ?? "",
                  selected.durationMinutes ?? "",
                ].join(":")}
                selected={selected}
                userId={userId}
                coursesQuery={coursesQuery}
                coursesBySlug={coursesBySlug}
                exercisesById={exercisesById}
                allExercisesPending={allExercisesQuery.isPending}
                allExercisesSuccess={allExercisesQuery.isSuccess}
                allExercisesError={allExercisesQuery.isError}
                onRetryAllExercises={() => void allExercisesQuery.refetch()}
                isServerUnavailable={serverUnavailableSet.has(selected.id)}
                onSaveNode={saveNode}
                onError={setError}
              />
              <div className={styles.connections}>
                <label className="form-field">
                  <span>Cấp độ</span>
                  <select
                    className="input"
                    value={selected.level}
                    onChange={(event) =>
                      update(
                        moveNode(
                          draft,
                          selected.id,
                          event.target.value as RoadmapLevel,
                        ),
                      )
                    }
                  >
                    {roadmapLevels.map((level) => (
                      <option key={level}>{level}</option>
                    ))}
                  </select>
                </label>
                <div className={styles.actions}>
                  <button
                    className="button button-secondary button-small"
                    type="button"
                    disabled={index < 1}
                    onClick={() =>
                      update(
                        moveNode(
                          draft,
                          selected.id,
                          selected.level,
                          peers[index - 1]?.id,
                        ),
                      )
                    }
                  >
                    Đưa lên
                  </button>
                  <button
                    className="button button-secondary button-small"
                    type="button"
                    disabled={index >= peers.length - 1}
                    onClick={() =>
                      update(
                        moveNode(
                          draft,
                          selected.id,
                          selected.level,
                          peers[index + 2]?.id,
                        ),
                      )
                    }
                  >
                    Đưa xuống
                  </button>
                </div>
              </div>
              <div className={styles.connections}>
                <h3>Liên kết tiên quyết</h3>
                <label className="form-field">
                  <span>Nối đến nút</span>
                  <select
                    className="input"
                    value={destination}
                    onChange={(event) => setDestination(event.target.value)}
                  >
                    <option value="">Chọn đích</option>
                    {draft.nodes
                      .filter(({ id }) => id !== selected.id)
                      .map((node) => (
                        <option key={node.id} value={node.id}>
                          {node.title} · {node.level}
                        </option>
                      ))}
                  </select>
                </label>
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={connect}
                  disabled={!destination}
                >
                  Tạo liên kết
                </button>
                {draft.edges
                  .filter(({ from }) => from === selected.id)
                  .map((edge) => (
                    <div key={edge.to} className={styles.edgeRow}>
                      <span>
                        {draft.nodes.find(({ id }) => id === edge.to)?.title}
                      </span>
                      <button
                        className="icon-button"
                        aria-label="Xóa liên kết"
                        type="button"
                        onClick={() =>
                          update({
                            ...draft,
                            edges: draft.edges.filter((item) => item !== edge),
                          })
                        }
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                <button
                  className="button button-ghost"
                  type="button"
                  onClick={() => {
                    if (
                      !window.confirm(
                        `Xóa nút “${selected.title}” và các liên kết của nó?`,
                      )
                    )
                      return;
                    select(undefined);
                    update(
                      {
                        ...draft,
                        nodes: draft.nodes.filter(
                          ({ id }) => id !== selected.id,
                        ),
                        edges: draft.edges.filter(
                          ({ from, to }) =>
                            from !== selected.id && to !== selected.id,
                        ),
                      },
                      "Đã xóa nút.",
                    );
                  }}
                >
                  Xóa nút
                </button>
              </div>
            </>
          ) : (
            <>
              <h2>Chỉnh sửa nút</h2>
              <p>Chọn một nút trên sơ đồ hoặc thêm nút mới.</p>
            </>
          )}
        </aside>
      </div>
      <PlacementEditor
        items={draft.placement ?? []}
        save={(placement) => update({ ...draft, placement })}
      />
    </div>
  );
}

function NodeInspector({
  selected,
  userId,
  coursesQuery,
  coursesBySlug,
  exercisesById,
  allExercisesPending,
  allExercisesSuccess,
  allExercisesError,
  onRetryAllExercises,
  isServerUnavailable,
  onSaveNode,
  onError,
}: {
  selected: RoadmapNode;
  userId: number;
  coursesQuery: UseQueryResult<AdminCourseItem[]>;
  coursesBySlug: ReadonlyMap<string, AdminCourseItem>;
  exercisesById: ReadonlyMap<number, AdminExerciseItem>;
  allExercisesPending: boolean;
  allExercisesSuccess: boolean;
  allExercisesError: boolean;
  onRetryAllExercises: () => void;
  isServerUnavailable: boolean;
  onSaveNode: (nextNode: RoadmapNode) => void;
  onError: (message: string) => void;
}) {
  const initialType: RoadmapResourceType = selected.exerciseId
    ? "EXERCISE"
    : selected.lessonSlug
      ? "LESSON"
      : "COURSE";
  const initialResolvedExercise = selected.exerciseId
    ? exercisesById.get(selected.exerciseId)
    : undefined;

  const [title, setTitle] = useState(selected.title);
  const [description, setDescription] = useState(selected.description);
  const [durationInput, setDurationInput] = useState(
    selected.durationMinutes != null ? String(selected.durationMinutes) : "",
  );
  const [resourceType, setResourceType] =
    useState<RoadmapResourceType>(initialType);
  const [pickerCourseSlug, setPickerCourseSlug] = useState(
    selected.courseSlug || initialResolvedExercise?.courseSlug || "",
  );
  const [pickerLessonSlug, setPickerLessonSlug] = useState(
    selected.lessonSlug || initialResolvedExercise?.lessonSlug || "",
  );
  const [pickerExerciseId, setPickerExerciseId] = useState<number | undefined>(
    selected.exerciseId,
  );
  const [pickerTouched, setPickerTouched] = useState(false);

  const resolvedExercise =
    !pickerTouched && selected.exerciseId
      ? exercisesById.get(selected.exerciseId)
      : undefined;
  const effectiveCourseSlug =
    pickerCourseSlug || resolvedExercise?.courseSlug || "";
  const effectiveLessonSlug =
    pickerLessonSlug || resolvedExercise?.lessonSlug || "";

  const courseDetailQuery = useQuery({
    queryKey: ["roadmap-admin", userId, "course", effectiveCourseSlug],
    queryFn: ({ signal }) =>
      fetchAdminCourseDetail(effectiveCourseSlug, signal),
    enabled:
      (resourceType === "LESSON" || resourceType === "EXERCISE") &&
      Boolean(effectiveCourseSlug),
  });

  const lessonExercisesQuery = useQuery({
    queryKey: [
      "roadmap-admin",
      userId,
      "exercises",
      effectiveCourseSlug,
      effectiveLessonSlug,
    ],
    queryFn: ({ signal }) =>
      fetchAdminExercises({
        courseSlug: effectiveCourseSlug,
        lessonSlug: effectiveLessonSlug,
        signal,
      }),
    enabled:
      resourceType === "EXERCISE" &&
      Boolean(effectiveCourseSlug) &&
      Boolean(effectiveLessonSlug),
  });

  const courses = coursesQuery.data ?? [];
  const sortedLessons = useMemo(
    () =>
      [...(courseDetailQuery.data?.lessons ?? [])].sort(
        (a, b) => a.position - b.position,
      ),
    [courseDetailQuery.data?.lessons],
  );
  const lessonExercises = lessonExercisesQuery.data ?? [];

  const selectedCourse = effectiveCourseSlug
    ? coursesBySlug.get(effectiveCourseSlug)
    : undefined;
  const selectedLesson = effectiveLessonSlug
    ? sortedLessons.find((lesson) => lesson.slug === effectiveLessonSlug)
    : undefined;
  const selectedExercise = pickerExerciseId
    ? (lessonExercises.find((item) => item.id === pickerExerciseId) ??
      exercisesById.get(pickerExerciseId))
    : undefined;

  const { resourceBadge, warningMessage } = describeSelectedResource({
    resourceType,
    effectiveCourseSlug,
    effectiveLessonSlug,
    pickerExerciseId,
    pickerTouched,
    isServerUnavailable,
    selectedCourse,
    selectedLesson,
    selectedExercise,
    coursesLoaded: coursesQuery.isSuccess,
    courseDetailLoaded: courseDetailQuery.isSuccess,
    courseDetailPublishedAt: courseDetailQuery.data?.publishedAt,
    lessonExercisesLoaded: lessonExercisesQuery.isSuccess,
    allExercisesSuccess,
  });

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = buildValidatedNode({
      selected,
      title,
      description,
      durationInput,
      resourceType,
      effectiveCourseSlug,
      effectiveLessonSlug,
      pickerExerciseId,
    });
    if ("error" in result) {
      onError(result.error);
      return;
    }
    onSaveNode(result.node);
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <h2>Thông tin nút</h2>
      <label className="form-field">
        <span>Tên nút</span>
        <input
          className="input"
          name="title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={200}
          required
        />
      </label>
      <label className="form-field">
        <span>Mô tả</span>
        <textarea
          className="textarea"
          name="description"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          maxLength={600}
          rows={3}
        />
      </label>
      <label className="form-field">
        <span>Thời lượng dự kiến (phút)</span>
        <input
          className="input"
          name="durationMinutes"
          type="number"
          min={1}
          max={MAX_DURATION_MINUTES}
          step={1}
          placeholder="Ví dụ: 45"
          value={durationInput}
          onChange={(event) => setDurationInput(event.target.value)}
        />
      </label>

      <div className={styles.pickerGroup}>
        <div className={styles.pickerHeader}>
          <h3>Tài nguyên liên kết</h3>
        </div>
        <label className="form-field">
          <span>Loại tài nguyên</span>
          <select
            className="input"
            value={resourceType}
            onChange={(event) => {
              const nextType = event.target.value as RoadmapResourceType;
              setPickerTouched(true);
              setResourceType(nextType);
              setPickerCourseSlug(effectiveCourseSlug);
              if (nextType === "COURSE") {
                setPickerLessonSlug("");
              } else {
                setPickerLessonSlug(effectiveLessonSlug);
              }
              setPickerExerciseId(undefined);
            }}
          >
            <option value="COURSE">Khóa học</option>
            <option value="LESSON">Bài học</option>
            <option value="EXERCISE">Bài tập Python</option>
          </select>
        </label>

        <label className="form-field">
          <span>Khóa học</span>
          <select
            className="input"
            value={effectiveCourseSlug}
            disabled={coursesQuery.isPending}
            onChange={(event) => {
              setPickerTouched(true);
              setPickerCourseSlug(event.target.value);
              setPickerLessonSlug("");
              setPickerExerciseId(undefined);
            }}
          >
            <option value="">
              {coursesQuery.isPending ? "Đang tải khóa học…" : "Chọn khóa học"}
            </option>
            {effectiveCourseSlug && !coursesBySlug.has(effectiveCourseSlug) && (
              <option value={effectiveCourseSlug}>
                {effectiveCourseSlug} (chưa tải)
              </option>
            )}
            {courses.map((course) => (
              <option key={course.slug} value={course.slug}>
                {course.title} (/{course.slug}) ·{" "}
                {course.publishedAt ? "Đã xuất bản" : "Bản nháp"}
              </option>
            ))}
          </select>
        </label>
        {coursesQuery.isError && (
          <PickerRetryError
            message="Không tải được danh sách khóa học."
            onRetry={() => void coursesQuery.refetch()}
          />
        )}

        {(resourceType === "LESSON" || resourceType === "EXERCISE") && (
          <>
            <label className="form-field">
              <span>Bài học</span>
              <select
                className="input"
                value={effectiveLessonSlug}
                disabled={!effectiveCourseSlug || courseDetailQuery.isPending}
                onChange={(event) => {
                  setPickerTouched(true);
                  setPickerCourseSlug(effectiveCourseSlug);
                  setPickerLessonSlug(event.target.value);
                  setPickerExerciseId(undefined);
                }}
              >
                <option value="">
                  {!effectiveCourseSlug
                    ? "Chọn khóa học trước"
                    : courseDetailQuery.isPending
                      ? "Đang tải bài học…"
                      : "Chọn bài học"}
                </option>
                {effectiveLessonSlug &&
                  !sortedLessons.some(
                    (lesson) => lesson.slug === effectiveLessonSlug,
                  ) && (
                    <option value={effectiveLessonSlug}>
                      {effectiveLessonSlug} (chưa tải)
                    </option>
                  )}
                {sortedLessons.map((lesson) => (
                  <option key={lesson.slug} value={lesson.slug}>
                    {lesson.position}. {lesson.title} ·{" "}
                    {lesson.publishedAt ? "Đã xuất bản" : "Bản nháp"}
                  </option>
                ))}
              </select>
            </label>
            {courseDetailQuery.isError && (
              <PickerRetryError
                message="Không tải được danh sách bài học."
                onRetry={() => void courseDetailQuery.refetch()}
              />
            )}
            {courseDetailQuery.isSuccess && sortedLessons.length === 0 && (
              <p className="field-help">Khóa học này chưa có bài học nào.</p>
            )}
          </>
        )}

        {resourceType === "EXERCISE" && (
          <>
            <label className="form-field">
              <span>Bài tập Python</span>
              <select
                className="input"
                value={pickerExerciseId ? String(pickerExerciseId) : ""}
                disabled={
                  !effectiveCourseSlug ||
                  !effectiveLessonSlug ||
                  lessonExercisesQuery.isPending
                }
                onChange={(event) => {
                  setPickerTouched(true);
                  setPickerCourseSlug(effectiveCourseSlug);
                  setPickerLessonSlug(effectiveLessonSlug);
                  setPickerExerciseId(Number(event.target.value) || undefined);
                }}
              >
                <option value="">
                  {!effectiveLessonSlug
                    ? "Chọn bài học trước"
                    : lessonExercisesQuery.isPending
                      ? "Đang tải bài tập…"
                      : "Chọn bài tập Python"}
                </option>
                {pickerExerciseId &&
                  !lessonExercises.some(
                    (item) => item.id === pickerExerciseId,
                  ) && (
                    <option value={String(pickerExerciseId)}>
                      {selectedExercise
                        ? `${selectedExercise.title} · ${formatDifficulty(selectedExercise.difficulty)} · ${selectedExercise.published ? "Đã xuất bản" : "Bản nháp"}`
                        : `Bài tập #${pickerExerciseId}`}
                    </option>
                  )}
                {lessonExercises.map((exercise) => (
                  <option key={exercise.id} value={String(exercise.id)}>
                    {exercise.title} · {formatDifficulty(exercise.difficulty)} ·{" "}
                    {exercise.published ? "Đã xuất bản" : "Bản nháp"}
                  </option>
                ))}
              </select>
            </label>
            {lessonExercisesQuery.isError && (
              <PickerRetryError
                message="Không tải được danh sách bài tập."
                onRetry={() => void lessonExercisesQuery.refetch()}
              />
            )}
            {lessonExercisesQuery.isSuccess && lessonExercises.length === 0 && (
              <p className="field-help">
                Bài học này chưa có bài tập Python nào.
              </p>
            )}
            {pickerExerciseId && !selectedExercise && allExercisesPending && (
              <p className="field-help">Đang tải thông tin bài tập…</p>
            )}
            {pickerExerciseId && !selectedExercise && allExercisesError && (
              <PickerRetryError
                message={`Chưa tra cứu được khóa/bài học của bài tập #${pickerExerciseId}.`}
                onRetry={onRetryAllExercises}
                retryLabel="Thử lại"
              />
            )}
          </>
        )}

        {resourceBadge && (
          <div className={styles.pickerStatusRow}>
            <span
              className={styles.resourceBadge}
              data-published={resourceBadge.published}
            >
              {resourceBadge.published ? "Đã xuất bản" : "Bản nháp"}
            </span>
            <span>{resourceBadge.summary}</span>
          </div>
        )}

        {warningMessage && (
          <div className={styles.warningNotice} role="status">
            <AlertTriangle size={16} aria-hidden="true" />
            <p>{warningMessage}</p>
          </div>
        )}
      </div>

      <button className="button button-secondary" type="submit">
        Lưu thông tin
      </button>
    </form>
  );
}
