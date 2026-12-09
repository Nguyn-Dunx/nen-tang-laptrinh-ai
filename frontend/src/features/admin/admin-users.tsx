"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  Search,
  ShieldAlert,
} from "lucide-react";
import { useEffect, useState } from "react";
import { ErrorState, LoadingState } from "@/components/feedback";
import { PageNavigation } from "@/components/page-navigation";
import { roleWorkspaces } from "@/features/auth/role-workspace";
import { useAuth } from "@/features/auth/use-auth";
import { api } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import { AdminError } from "./admin-shared";
import styles from "./admin-users.module.css";

type Schema = components["schemas"];
type AdminUser = Schema["AdminUser"];
type AdminUserPage = Schema["AdminUserPage"];
type UpdateUserRole = Schema["UpdateUserRole"];
type AccountRole = AdminUser["role"];

const PAGE_SIZE = 20;
const roleOptions = ["LEARNER", "AUTHOR", "ADMIN"] as const;

const roleBadgeClass: Record<AccountRole, string> = {
  LEARNER: styles.roleLearner,
  AUTHOR: styles.roleAuthor,
  ADMIN: styles.roleAdmin,
};

const userTimeFormatter = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

function formatUserCreatedAt(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return userTimeFormatter.format(date);
}

function adminUsersPath(params: {
  query?: string;
  role?: AccountRole | "";
  page: number;
  size: number;
}) {
  const search = new URLSearchParams({
    page: String(params.page),
    size: String(params.size),
  });
  const trimmed = params.query?.trim();
  if (trimmed) search.set("query", trimmed);
  if (params.role) search.set("role", params.role);
  return `/admin/users?${search.toString()}`;
}

export function AdminUsers() {
  const { user } = useAuth();
  if (user?.role !== "ADMIN") return null;
  return <UsersManager key={user.id} currentAdminId={user.id} />;
}

function UsersManager({ currentAdminId }: { currentAdminId: number }) {
  const queryClient = useQueryClient();
  const [searchInput, setSearchInput] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<AccountRole | "">("");
  const [page, setPage] = useState(0);
  const [pendingChange, setPendingChange] = useState<{
    userId: number;
    role: AccountRole;
  } | null>(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const users = useQuery({
    queryKey: ["admin-users", currentAdminId, debouncedQuery, roleFilter, page],
    queryFn: ({ signal }) =>
      api.get<AdminUserPage>(
        adminUsersPath({
          query: debouncedQuery,
          role: roleFilter,
          page,
          size: PAGE_SIZE,
        }),
        { signal },
      ),
  });

  const updateRole = useMutation({
    mutationFn: ({ userId, role }: { userId: number; role: AccountRole }) => {
      const body: UpdateUserRole = { role };
      return api.put<AdminUser>(`/admin/users/${userId}/role`, body);
    },
    onSuccess: (updated) => {
      setPendingChange(null);
      setNotice(
        `Đã cập nhật vai trò của ${updated.email} thành ${roleWorkspaces[updated.role].label} và kết thúc các phiên đăng nhập hiện tại.`,
      );
      void queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      void queryClient.invalidateQueries({ queryKey: ["editorial"] });
    },
    onError: () => {
      setNotice("");
    },
  });

  const hasFilters = Boolean(searchInput.trim() || roleFilter);
  const hasVisibleConfirm = Boolean(
    pendingChange &&
    users.data?.items.some(
      (account) =>
        account.id === pendingChange.userId &&
        account.role !== pendingChange.role,
    ),
  );

  function clearFilters() {
    setSearchInput("");
    setDebouncedQuery("");
    setRoleFilter("");
    setPage(0);
    setPendingChange(null);
    updateRole.reset();
  }

  return (
    <div className="admin-stack">
      <header className="admin-page-heading">
        <div>
          <h1>Người dùng &amp; Phân quyền</h1>
          <p>
            Tra cứu tài khoản theo email, lọc theo vai trò và điều chỉnh quyền
            truy cập trên hệ thống.
          </p>
        </div>
      </header>

      <section
        className={`panel ${styles.panel}`}
        aria-labelledby="admin-users-heading"
      >
        <div className={styles.panelHeader}>
          <h2 id="admin-users-heading">Danh sách tài khoản</h2>
          {users.data && (
            <span className={`status-badge ${styles.totalBadge}`}>
              {users.data.totalElements} tài khoản
            </span>
          )}
        </div>

        <div className={styles.filterBar}>
          <div className="form-field">
            <label htmlFor="admin-users-search">Tìm theo email</label>
            <span className={styles.searchWrap}>
              <Search
                size={16}
                className={styles.searchIcon}
                aria-hidden="true"
              />
              <input
                id="admin-users-search"
                className={`input ${styles.searchInput}`}
                type="search"
                maxLength={254}
                placeholder="nguoidung@example.com"
                value={searchInput}
                onChange={({ target }) => {
                  setSearchInput(target.value);
                  setPage(0);
                  setPendingChange(null);
                  setNotice("");
                  updateRole.reset();
                }}
              />
            </span>
          </div>

          <div className="form-field">
            <label htmlFor="admin-users-role-filter">Lọc theo vai trò</label>
            <select
              id="admin-users-role-filter"
              className="input"
              value={roleFilter}
              onChange={({ target }) => {
                setRoleFilter(target.value as AccountRole | "");
                setPage(0);
                setPendingChange(null);
                setNotice("");
                updateRole.reset();
              }}
            >
              <option value="">Tất cả vai trò</option>
              {roleOptions.map((role) => (
                <option key={role} value={role}>
                  {roleWorkspaces[role].label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {hasFilters && (
          <div className={styles.filterStatus}>
            <span>
              Đang lọc danh sách
              {debouncedQuery ? ` theo email “${debouncedQuery}”` : ""}
              {roleFilter
                ? ` · vai trò ${roleWorkspaces[roleFilter].label}`
                : ""}
              .
            </span>
            <button
              type="button"
              className="button button-secondary"
              onClick={clearFilters}
            >
              Xóa bộ lọc
            </button>
          </div>
        )}

        {notice && (
          <p className="success-message" role="status">
            {notice}
          </p>
        )}

        {!hasVisibleConfirm && updateRole.isError && (
          <AdminError error={updateRole.error} />
        )}

        {users.isPending && (
          <LoadingState label="Đang tải danh sách tài khoản…" />
        )}

        {users.isError && (
          <ErrorState error={users.error} retry={() => void users.refetch()} />
        )}

        {users.data && (
          <>
            {users.data.items.length > 0 ? (
              <ul className={styles.userList}>
                {users.data.items.map((account) => {
                  const isSelf = account.id === currentAdminId;
                  const isRowPending =
                    pendingChange?.userId === account.id &&
                    pendingChange.role !== account.role;
                  const selectedRole = isRowPending
                    ? pendingChange.role
                    : account.role;
                  const selectId = `user-role-${account.id}`;
                  const selfNoteId = `user-self-note-${account.id}`;

                  return (
                    <li key={account.id} className={styles.userItem}>
                      <div className={styles.userMain}>
                        <div className={styles.userIdentity}>
                          <div className={styles.userTitleRow}>
                            <span className={styles.userId}>#{account.id}</span>
                            <strong className={styles.userEmail}>
                              {account.email}
                            </strong>
                            {isSelf && (
                              <span className={styles.selfTag}>Bạn</span>
                            )}
                          </div>

                          <div className={styles.userMetaRow}>
                            <span
                              className={`${styles.roleBadge} ${roleBadgeClass[account.role]}`}
                            >
                              {roleWorkspaces[account.role].label}
                            </span>

                            {account.emailVerified ? (
                              <span className={styles.verifiedBadge}>
                                <CheckCircle2 size={12} aria-hidden="true" />
                                Đã xác minh
                              </span>
                            ) : (
                              <span className={styles.unverifiedBadge}>
                                <Clock size={12} aria-hidden="true" />
                                Chưa xác minh
                              </span>
                            )}

                            <span className={styles.metaItem}>
                              <Calendar size={12} aria-hidden="true" />
                              <span>
                                Tạo lúc{" "}
                                <time dateTime={account.createdAt}>
                                  {formatUserCreatedAt(account.createdAt)}
                                </time>
                              </span>
                            </span>
                          </div>
                        </div>

                        <div className={styles.roleControl}>
                          <div className="form-field">
                            <label htmlFor={selectId}>Vai trò</label>
                            <select
                              id={selectId}
                              className="input"
                              aria-label={`Vai trò của ${account.email}`}
                              aria-describedby={isSelf ? selfNoteId : undefined}
                              disabled={isSelf || updateRole.isPending}
                              value={selectedRole}
                              onChange={({ target }) => {
                                const nextRole = target.value as AccountRole;
                                setNotice("");
                                updateRole.reset();
                                if (nextRole === account.role) {
                                  setPendingChange(null);
                                } else {
                                  setPendingChange({
                                    userId: account.id,
                                    role: nextRole,
                                  });
                                }
                              }}
                            >
                              {roleOptions.map((role) => (
                                <option key={role} value={role}>
                                  {roleWorkspaces[role].label}
                                </option>
                              ))}
                            </select>
                          </div>

                          {isSelf && (
                            <p id={selfNoteId} className={styles.selfNote}>
                              <ShieldAlert size={14} aria-hidden="true" />
                              <span>
                                Bạn không thể tự thay đổi vai trò của chính mình
                              </span>
                            </p>
                          )}
                        </div>
                      </div>

                      {isRowPending && (
                        <div
                          className={styles.confirmBox}
                          role="region"
                          aria-label={`Xác nhận đổi vai trò cho ${account.email}`}
                        >
                          <div className={styles.confirmMessage}>
                            <AlertTriangle size={16} aria-hidden="true" />
                            <p>
                              Đổi vai trò của <strong>{account.email}</strong>{" "}
                              từ{" "}
                              <strong>
                                {roleWorkspaces[account.role].label}
                              </strong>{" "}
                              sang{" "}
                              <strong>
                                {roleWorkspaces[pendingChange.role].label}
                              </strong>{" "}
                              sẽ kết thúc tất cả phiên đăng nhập hiện tại của
                              tài khoản này.
                            </p>
                          </div>
                          {updateRole.isError && (
                            <AdminError error={updateRole.error} />
                          )}
                          <div className={styles.confirmActions}>
                            <button
                              type="button"
                              className="button button-primary"
                              disabled={updateRole.isPending}
                              onClick={() =>
                                updateRole.mutate({
                                  userId: account.id,
                                  role: pendingChange.role,
                                })
                              }
                            >
                              {updateRole.isPending
                                ? "Đang cập nhật…"
                                : "Xác nhận đổi vai trò"}
                            </button>
                            <button
                              type="button"
                              className="button button-secondary"
                              disabled={updateRole.isPending}
                              onClick={() => {
                                setPendingChange(null);
                                updateRole.reset();
                              }}
                            >
                              Hủy
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className={styles.emptyBox}>
                <p>
                  {hasFilters
                    ? "Không tìm thấy tài khoản phù hợp với bộ lọc hiện tại."
                    : "Chưa có tài khoản nào trong hệ thống."}
                </p>
                {hasFilters && (
                  <button
                    type="button"
                    className="button button-secondary"
                    onClick={clearFilters}
                  >
                    Xóa bộ lọc
                  </button>
                )}
              </div>
            )}

            <PageNavigation
              {...users.data}
              onPage={(next) => {
                setPage(next);
                setPendingChange(null);
                updateRole.reset();
              }}
            />
          </>
        )}
      </section>
    </div>
  );
}
