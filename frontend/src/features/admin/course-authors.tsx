"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Clock, Search, UserPlus } from "lucide-react";
import { useEffect, useState } from "react";
import { ErrorState, LoadingState } from "@/components/feedback";
import { PageNavigation } from "@/components/page-navigation";
import { useAuth } from "@/features/auth/use-auth";
import {
  adminAuthorsPath,
  type AdminAuthorPage,
  type CourseAuthorList,
} from "@/features/content/editorial-api";
import { api } from "@/lib/api/client";
import { AdminError } from "./admin-shared";
import styles from "./admin-content-review.module.css";

const DIRECTORY_PAGE_SIZE = 8;

export function CourseAuthors({ slug }: { slug: string }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [authorId, setAuthorId] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [directoryPage, setDirectoryPage] = useState(0);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const path = "/admin/courses/" + encodeURIComponent(slug) + "/authors";
  const key = ["editorial", user?.id, "assignments", slug];
  const authors = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => api.get<CourseAuthorList>(path, { signal }),
    enabled: user?.role === "ADMIN",
  });
  const directory = useQuery({
    queryKey: [
      "editorial",
      user?.id,
      "authors-directory",
      debouncedQuery,
      directoryPage,
    ],
    queryFn: ({ signal }) =>
      api.get<AdminAuthorPage>(
        adminAuthorsPath({
          query: debouncedQuery,
          page: directoryPage,
          size: DIRECTORY_PAGE_SIZE,
        }),
        { signal },
      ),
    enabled: user?.role === "ADMIN",
  });

  const change = useMutation({
    mutationFn: ({ id, grant }: { id: number; grant: boolean }) =>
      grant
        ? api.put<void>(path + "/" + id)
        : api.delete<void>(path + "/" + id),
    onSuccess: (_data, variables) => {
      setAuthorId("");
      setNotice(
        variables.grant
          ? "Đã phân công tác giả cho khóa học."
          : "Đã gỡ phân công tác giả.",
      );
      void queryClient.invalidateQueries({ queryKey: key });
      void queryClient.invalidateQueries({
        queryKey: ["editorial", user?.id, "courses"],
      });
    },
    onError: () => {
      setNotice("");
    },
  });

  const assignedIds = new Set(authors.data?.authors.map((item) => item.id));
  const id = Number(authorId);

  return (
    <section
      className={`panel ${styles.authorSection}`}
      aria-labelledby="author-assignment"
    >
      <h2 id="author-assignment">Tác giả phụ trách</h2>
      {authors.isPending && <LoadingState label="Đang tải phân công…" />}
      <AdminError error={change.error ?? authors.error} />
      {notice && (
        <p className="success-message" role="status">
          {notice}
        </p>
      )}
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
          <p className={styles.authorFallbackHint}>
            Khóa học chưa có tác giả phụ trách.
          </p>
        ))}

      <div className={styles.authorDirectory}>
        <h3>Tìm và phân công theo email</h3>
        <label className="form-field">
          <span>Tìm tác giả theo email</span>
          <span className={styles.authorSearchWrap}>
            <Search
              size={16}
              className={styles.authorSearchIcon}
              aria-hidden="true"
            />
            <input
              className={`input ${styles.authorSearchInput}`}
              type="search"
              maxLength={254}
              placeholder="author@example.com"
              value={searchInput}
              onChange={({ target }) => {
                setSearchInput(target.value);
                setDirectoryPage(0);
              }}
            />
          </span>
        </label>
        {directory.isPending && (
          <LoadingState label="Đang tải danh sách tác giả…" />
        )}
        {directory.isError && (
          <ErrorState
            error={directory.error}
            retry={() => void directory.refetch()}
          />
        )}
        {directory.data && (
          <>
            {directory.data.items.length > 0 ? (
              <ul className={styles.authorCandidateList}>
                {directory.data.items.map((candidate) => {
                  const isAssigned = assignedIds.has(candidate.id);
                  return (
                    <li key={candidate.id} className={styles.authorCandidate}>
                      <div className={styles.authorCandidateInfo}>
                        <span className={styles.authorCandidateEmail}>
                          {candidate.email}
                        </span>
                        <span className={styles.authorCandidateMeta}>
                          <span>ID #{candidate.id}</span>
                          {candidate.emailVerified ? (
                            <span className={styles.verifiedBadge}>
                              <CheckCircle2 size={12} aria-hidden="true" />
                              Đã xác minh
                            </span>
                          ) : (
                            <span className={styles.unverifiedBadge}>
                              <Clock size={12} aria-hidden="true" />
                              Chưa xác minh email
                            </span>
                          )}
                        </span>
                      </div>
                      {isAssigned ? (
                        <span className={styles.assignedPill}>
                          <CheckCircle2 size={14} aria-hidden="true" />
                          Đã phân công
                        </span>
                      ) : (
                        <button
                          className="button button-secondary"
                          type="button"
                          disabled={change.isPending}
                          aria-label={`Phân công ${candidate.email}`}
                          onClick={() =>
                            change.mutate({ id: candidate.id, grant: true })
                          }
                        >
                          <UserPlus size={15} aria-hidden="true" />
                          Phân công
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className={styles.authorFallbackHint}>
                {debouncedQuery
                  ? "Không tìm thấy tài khoản tác giả khớp email này."
                  : "Chưa có tài khoản tác giả nào trong hệ thống."}
              </p>
            )}
            <PageNavigation
              {...directory.data}
              onPage={(next) => setDirectoryPage(next)}
            />
          </>
        )}
      </div>

      <form
        className={`admin-form ${styles.authorFallback}`}
        onSubmit={(event) => {
          event.preventDefault();
          if (id > 0 && Number.isSafeInteger(id))
            change.mutate({ id, grant: true });
        }}
      >
        <h3>Phân công nhanh theo ID</h3>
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
