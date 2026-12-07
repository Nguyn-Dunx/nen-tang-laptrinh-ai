"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { LoadingState } from "@/components/feedback";
import { useAuth } from "@/features/auth/use-auth";
import type { CourseAuthorList } from "@/features/content/editorial-api";
import { api } from "@/lib/api/client";
import { AdminError } from "./admin-shared";

export function CourseAuthors({ slug }: { slug: string }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [authorId, setAuthorId] = useState("");
  const path = "/admin/courses/" + encodeURIComponent(slug) + "/authors";
  const key = ["editorial", user?.id, "assignments", slug];
  const authors = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => api.get<CourseAuthorList>(path, { signal }),
    enabled: user?.role === "ADMIN",
  });
  const change = useMutation({
    mutationFn: ({ id, grant }: { id: number; grant: boolean }) =>
      grant
        ? api.put<void>(path + "/" + id)
        : api.delete<void>(path + "/" + id),
    onSuccess: () => {
      setAuthorId("");
      void queryClient.invalidateQueries({ queryKey: key });
      void queryClient.invalidateQueries({
        queryKey: ["editorial", user?.id, "courses"],
      });
    },
  });
  const id = Number(authorId);
  return (
    <section className="panel" aria-labelledby="author-assignment">
      <h2 id="author-assignment">Tác giả phụ trách</h2>
      {authors.isPending && <LoadingState label="Đang tải phân công…" />}
      <AdminError error={change.error ?? authors.error} />
      {authors.data &&
        (authors.data.authors.length > 0 ? (
          <ul className="admin-lesson-list">
            {authors.data.authors.map((author) => (
              <li key={author.id}>
                <span style={{ overflowWrap: "anywhere" }}>
                  {author.email} · #{author.id}
                </span>
                <button
                  className="button button-secondary"
                  type="button"
                  disabled={change.isPending}
                  aria-label={"Gỡ phân công " + author.email}
                  onClick={() => {
                    if (
                      window.confirm("Gỡ quyền biên soạn khóa này của tác giả?")
                    )
                      change.mutate({ id: author.id, grant: false });
                  }}
                >
                  Gỡ
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p>Khóa học chưa có tác giả phụ trách.</p>
        ))}
      <form
        className="admin-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (id > 0 && Number.isSafeInteger(id))
            change.mutate({ id, grant: true });
        }}
      >
        <label className="form-field">
          <span>ID tài khoản tác giả</span>
          <input
            className="input"
            type="number"
            min={1}
            step={1}
            required
            value={authorId}
            onChange={({ target }) => setAuthorId(target.value)}
          />
        </label>
        <button
          className="button button-secondary"
          disabled={change.isPending || !(id > 0 && Number.isSafeInteger(id))}
        >
          Phân công tác giả
        </button>
      </form>
    </section>
  );
}
