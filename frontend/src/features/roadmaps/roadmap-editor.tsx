"use client";

import { Download, Plus, Trash2, Upload } from "lucide-react";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { useAuth } from "@/features/auth/use-auth";
import { downloadText } from "@/lib/download-text";
import { roadmapExample } from "./roadmap-example";
import { RoadmapGraph } from "./roadmap-graph";
import { PlacementEditor } from "./placement-editor";
import { SharedRoadmapControls } from "./shared-roadmap-controls";
import {
  edgeError,
  MAX_NODES,
  moveNode,
  newRoadmap,
  parseRoadmap,
  roadmapLevels,
  validCourseSlug,
  type RoadmapDraft,
  type RoadmapLevel,
} from "./roadmap-model";
import styles from "./roadmap.module.css";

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
  const selected = draft.nodes.find((node) => node.id === selectedId);
  const peers = draft.nodes.filter((node) => node.level === selected?.level);
  const index = peers.findIndex((node) => node.id === selectedId);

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
    const node = {
      id: crypto.randomUUID(),
      level: selected?.level ?? roadmapLevels[0],
      title: "Nút mới",
      description: "",
      courseSlug: "",
    };
    update({ ...draft, nodes: [...draft.nodes, node] }, "Đã thêm nút.");
    select(node.id);
  }

  function saveNode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    const values = new FormData(event.currentTarget);
    const title = String(values.get("title")).trim();
    const description = String(values.get("description")).trim();
    const courseSlug = String(values.get("courseSlug")).trim();
    const lessonSlug = String(values.get("lessonSlug")).trim();
    const exerciseId = Number(values.get("exerciseId"));
    if (
      !title ||
      !validCourseSlug.test(courseSlug) ||
      !validCourseSlug.test(lessonSlug) ||
      (lessonSlug && !courseSlug) ||
      (exerciseId &&
        (!Number.isSafeInteger(exerciseId) || exerciseId < 1 || courseSlug))
    ) {
      setError(
        "Nhập tiêu đề và gắn một khóa, một bài học trong khóa hoặc một ID bài tập.",
      );
      return;
    }
    const nodes = draft.nodes.map((node) =>
      node.id === selected.id
        ? {
            ...node,
            title,
            description,
            courseSlug,
            lessonSlug: lessonSlug || undefined,
            exerciseId: exerciseId || undefined,
          }
        : node,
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
          onMove={(id, level, before) => {
            select(id);
            update(moveNode(draft, id, level, before), "Đã cập nhật vị trí.");
          }}
        />
        <aside className={styles.inspector} aria-label="Chỉnh sửa nút">
          {selected ? (
            <>
              <form
                key={selected.id}
                className={styles.form}
                onSubmit={saveNode}
              >
                <h2>Thông tin nút</h2>
                <label className="form-field">
                  <span>Tên nút</span>
                  <input
                    className="input"
                    name="title"
                    defaultValue={selected.title}
                    maxLength={200}
                    required
                  />
                </label>
                <label className="form-field">
                  <span>Mô tả</span>
                  <textarea
                    className="textarea"
                    name="description"
                    defaultValue={selected.description}
                    maxLength={600}
                    rows={3}
                  />
                </label>
                <label className="form-field">
                  <span>Đường dẫn bài học trong khóa</span>
                  <input
                    className="input"
                    name="lessonSlug"
                    defaultValue={selected.lessonSlug}
                    maxLength={100}
                    placeholder="xin-chao-python"
                  />
                </label>
                <label className="form-field">
                  <span>ID bài tập (dùng riêng)</span>
                  <input
                    className="input"
                    name="exerciseId"
                    type="number"
                    min={1}
                    step={1}
                    defaultValue={selected.exerciseId}
                  />
                </label>
                <label className="form-field">
                  <span>Đường dẫn khóa học (tùy chọn)</span>
                  <input
                    className="input"
                    name="courseSlug"
                    defaultValue={selected.courseSlug}
                    maxLength={100}
                    placeholder="python-co-ban"
                  />
                </label>
                <button className="button button-secondary" type="submit">
                  Lưu thông tin
                </button>
              </form>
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
