"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { PageNavigation } from "@/components/page-navigation";
import { ErrorReference } from "@/components/error-reference";
import { ApiError, api, getErrorMessage } from "@/lib/api/client";
import {
  adminRoadmapPath,
  fromLearningPath,
  saveLearningPath,
  type LearningPathDraft,
  type LearningPathDraftPage,
  type PublishedLearningPath,
} from "./learning-path-api";
import { validCourseSlug, type RoadmapDraft } from "./roadmap-model";
import styles from "./roadmap.module.css";

export function SharedRoadmapControls({
  draft,
  apply,
  onUnavailableChange,
  userId,
}: {
  draft: RoadmapDraft;
  apply: (draft: RoadmapDraft) => void;
  onUnavailableChange?: (nodeIds: string[]) => void;
  userId: number;
}) {
  const client = useQueryClient();
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<number>();
  const [saved, setSaved] = useState<LearningPathDraft>();
  const [savedGraph, setSavedGraph] = useState("");
  const [slug, setSlug] = useState("");
  const [notice, setNotice] = useState("");
  const listKey = ["learning-path-admin", userId, "list"];
  const dirty = JSON.stringify(draft) !== savedGraph;
  const list = useQuery({
    queryKey: [...listKey, page],
    queryFn: ({ signal }) =>
      api.get<LearningPathDraftPage>("/admin/learning-paths?page=" + page, {
        signal,
      }),
  });
  function loaded(graph: LearningPathDraft, message: string) {
    const next = fromLearningPath(graph);
    setSaved(graph);
    setSelected(graph.id);
    setSlug(graph.slug);
    setSavedGraph(JSON.stringify(next));
    setNotice(message);
    onUnavailableChange?.(graph.unavailableNodeIds ?? []);
    apply(next);
  }
  const open = useMutation({
    mutationFn: (id: number) =>
      api.get<LearningPathDraft>(adminRoadmapPath(id) + "/draft"),
    onSuccess: (graph) => loaded(graph, "Đã mở bản nháp trên máy chủ."),
  });
  const save = useMutation({
    mutationFn: async (snapshot: RoadmapDraft) => {
      const body = saveLearningPath(snapshot, saved?.revision ?? 1);
      let target = saved;
      if (!target) {
        target = await api.post<LearningPathDraft>("/admin/learning-paths", {
          slug: slug.trim(),
          title: body.title,
          description: body.description,
        });
        setSaved(target);
        setSelected(target.id);
        void client.invalidateQueries({ queryKey: listKey });
      }
      return api.put<LearningPathDraft>(
        adminRoadmapPath(target.id) + "/draft",
        { ...body, revision: target.revision },
      );
    },
    onSuccess: (graph, snapshot) => {
      setSaved(graph);
      setSavedGraph(JSON.stringify(snapshot));
      setNotice("Đã lưu lộ trình trên máy chủ.");
      onUnavailableChange?.(graph.unavailableNodeIds ?? []);
      void client.invalidateQueries({ queryKey: listKey });
    },
  });
  const publish = useMutation({
    mutationFn: () =>
      api.post<PublishedLearningPath>(
        adminRoadmapPath(saved!.id) + "/publication",
        { revision: saved!.revision },
      ),
    onSuccess: (release) => {
      setSaved((previous) =>
        previous
          ? { ...previous, publishedRevision: release.version }
          : previous,
      );
      setNotice("Đã xuất bản lộ trình.");
      onUnavailableChange?.([]);
      void client.invalidateQueries({ queryKey: listKey });
      void client.invalidateQueries({ queryKey: ["learning-path-public"] });
    },
  });
  const busy = open.isPending || save.isPending || publish.isPending;
  const error = open.error ?? save.error ?? publish.error ?? list.error;
  const status =
    saved &&
    (saved.publishedRevision === saved.revision
      ? "Phiên bản " + saved.revision + " đang công khai"
      : "Bản nháp phiên bản " + saved.revision);
  function reopen() {
    if (
      selected &&
      ((!draft.nodes.length && !draft.title) ||
        !dirty ||
        window.confirm("Mở bản trên máy chủ và bỏ chỉnh sửa trong tab?"))
    ) {
      save.reset();
      publish.reset();
      open.mutate(selected);
    }
  }
  return (
    <section className={styles.form} aria-labelledby="roadmap-server-title">
      <h2 id="roadmap-server-title">Lộ trình trên máy chủ</h2>
      <label className="form-field">
        <span>Bản nháp lộ trình</span>
        <select
          className="input"
          value={selected ?? ""}
          disabled={busy}
          onChange={({ target }) =>
            setSelected(Number(target.value) || undefined)
          }
        >
          <option value="">Chọn bản nháp đã lưu</option>
          {saved && !list.data?.items.some(({ id }) => id === saved.id) && (
            <option value={saved.id}>{saved.title}</option>
          )}
          {list.data?.items.map((item) => (
            <option value={item.id} key={item.id}>
              {item.title}
            </option>
          ))}
        </select>
      </label>
      {list.data && (
        <PageNavigation
          {...list.data}
          onPage={(next) => {
            setPage(next);
            setSelected(saved?.id);
          }}
        />
      )}
      <div className={styles.actions}>
        <button
          className="button button-secondary"
          type="button"
          disabled={!selected || busy}
          onClick={reopen}
        >
          Mở bản trên máy chủ
        </button>
        {list.isError && (
          <button
            className="button button-secondary"
            type="button"
            onClick={() => void list.refetch()}
          >
            Tải lại danh sách
          </button>
        )}
      </div>
      <label className="form-field">
        <span>Đường dẫn lộ trình</span>
        <input
          className="input"
          value={slug}
          onChange={({ target }) => setSlug(target.value)}
          maxLength={100}
          disabled={busy || !!saved}
        />
      </label>
      {status && <p className="muted">{status}</p>}
      {notice && <p role="status">{notice}</p>}
      {error && (
        <p className="error-message" role="alert">
          {error instanceof ApiError ? getErrorMessage(error) : error.message}
          <ErrorReference error={error} />
        </p>
      )}
      <div className={styles.actions}>
        <button
          className="button button-primary"
          type="button"
          disabled={
            busy ||
            !draft.title.trim() ||
            !draft.nodes.length ||
            !dirty ||
            (!saved && (!slug || !validCourseSlug.test(slug)))
          }
          onClick={() => {
            open.reset();
            publish.reset();
            setNotice("");
            save.mutate(draft);
          }}
        >
          Lưu lộ trình lên máy chủ
        </button>
        <button
          className="button button-secondary"
          type="button"
          disabled={
            busy ||
            !saved ||
            dirty ||
            saved.publishedRevision === saved.revision
          }
          onClick={() => {
            save.reset();
            setNotice("");
            publish.mutate();
          }}
        >
          Xuất bản lộ trình
        </button>
      </div>
    </section>
  );
}
