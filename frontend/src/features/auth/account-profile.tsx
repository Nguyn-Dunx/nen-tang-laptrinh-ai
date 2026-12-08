"use client";

import {
  ArrowRight,
  CheckCircle2,
  Hash,
  KeyRound,
  LogOut,
  Mail,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { ErrorState, LoadingState } from "@/components/feedback";
import { useAuth } from "./use-auth";
import { roleWorkspaces } from "./role-workspace";
import { VerificationRequest } from "./verification-request";
import { SecurityError } from "./security-error";
import "./auth-security.css";

export function AccountProfile() {
  const auth = useAuth();
  const workspace = auth.user && roleWorkspaces[auth.user.role];
  return (
    <main id="main-content" className="account-page page-container">
      {auth.isPending ? (
        <LoadingState label="Đang mở tài khoản…" />
      ) : auth.error ? (
        <ErrorState error={auth.error} retry={() => void auth.refetch()} />
      ) : !auth.user ? (
        <section className="account-access">
          <UserRound size={34} />
          <h1>Tài khoản của bạn</h1>
          <p>
            Đăng nhập để xem thông tin tài khoản và trạng thái xác minh email.
          </p>
          <Link
            className="button button-primary"
            href="/login?returnTo=%2Faccount"
          >
            Đăng nhập
            <ArrowRight size={17} />
          </Link>
        </section>
      ) : (
        <>
          <header className="account-heading">
            <span className="account-avatar" aria-hidden="true">
              {auth.user.email.slice(0, 1).toLocaleUpperCase("vi")}
            </span>
            <div>
              <h1>Tài khoản của bạn</h1>
              <p>Quản lý thông tin, quyền truy cập và bảo mật tài khoản.</p>
            </div>
          </header>
          <div className="account-layout">
            <section
              className="account-details"
              aria-labelledby="account-details-title"
            >
              <h2 id="account-details-title">Thông tin tài khoản</h2>
              <dl>
                <div>
                  <dt>
                    <Mail size={17} aria-hidden="true" /> Email
                  </dt>
                  <dd>{auth.user.email}</dd>
                </div>
                <div>
                  <dt>
                    <Hash size={17} aria-hidden="true" /> ID tài khoản
                  </dt>
                  <dd className="account-id">#{auth.user.id}</dd>
                </div>
                <div>
                  <dt>
                    <UserRound size={17} /> Vai trò
                  </dt>
                  <dd>{workspace?.label}</dd>
                </div>
                <div>
                  <dt>
                    <ShieldCheck size={17} /> Trạng thái email
                  </dt>
                  <dd
                    className={
                      auth.user.emailVerified
                        ? "account-verified"
                        : "account-unverified"
                    }
                  >
                    {auth.user.emailVerified ? (
                      <>
                        <CheckCircle2 size={16} /> Đã xác minh
                      </>
                    ) : (
                      <>
                        <Mail size={16} /> Chưa xác minh
                      </>
                    )}
                  </dd>
                </div>
              </dl>
              {workspace && (
                <p>
                  <Link className="text-link" href={workspace.home}>
                    {workspace.title}
                    <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                </p>
              )}
              <SecurityError error={auth.logoutError} />
              <button
                className="button button-secondary"
                disabled={auth.isLoggingOut}
                onClick={() => {
                  void auth.logout().catch(() => undefined);
                }}
              >
                <LogOut size={16} />
                {auth.isLoggingOut ? "Đang đăng xuất…" : "Đăng xuất"}
              </button>
            </section>
            <div className="account-actions">
              {!auth.user.emailVerified && (
                <section
                  className="account-action"
                  aria-labelledby="account-verification-title"
                >
                  <span className="account-action-icon">
                    <Mail size={22} />
                  </span>
                  <h2 id="account-verification-title">
                    Xác minh địa chỉ email
                  </h2>
                  <p>
                    Nhận liên kết xác minh để tài khoản sẵn sàng cho các chức
                    năng thực hành và gia sư AI.
                  </p>
                  <VerificationRequest />
                </section>
              )}
              <section
                className="account-action"
                aria-labelledby="account-password-title"
              >
                <span className="account-action-icon">
                  <KeyRound size={22} />
                </span>
                <h2 id="account-password-title">Mật khẩu và đăng nhập</h2>
                <p>
                  Bạn có thể đặt lại mật khẩu qua email tài khoản. Sau khi đổi,
                  các phiên đăng nhập cũ sẽ kết thúc.
                </p>
                <Link className="text-link" href="/reset-password">
                  Đặt lại mật khẩu
                  <ArrowRight size={16} />
                </Link>
              </section>
            </div>
          </div>
        </>
      )}
    </main>
  );
}
