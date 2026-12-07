"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, CheckCircle2, MailCheck } from "lucide-react";
import Link from "next/link";
import { LoadingState } from "@/components/feedback";
import { ApiError, api } from "@/lib/api/client";
import { SecurityError } from "./security-error";
import { SecurityLayout } from "./security-layout";
import { useActionToken } from "./use-action-token";
import { authQueryKey, useAuth } from "./use-auth";
import { roleWorkspaces } from "./role-workspace";
import { VerificationRequest } from "./verification-request";

export function VerifyEmail() {
  const action = useActionToken();
  return <VerificationFlow key={action.generation} action={action} />;
}

function VerificationFlow({
  action,
}: {
  action: ReturnType<typeof useActionToken>;
}) {
  const auth = useAuth();
  const workspace = auth.user && roleWorkspaces[auth.user.role];
  const queryClient = useQueryClient();
  const confirm = useMutation({
    mutationFn: () =>
      api.post<void>("/auth/email-verification/confirm", {
        token: action.token,
      }),
    onSuccess: async () => {
      action.forget();
      await queryClient.cancelQueries({ queryKey: authQueryKey });
      await queryClient.invalidateQueries({ queryKey: authQueryKey });
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === "ACCOUNT_TOKEN_INVALID") {
        action.forget();
        void queryClient.invalidateQueries({ queryKey: authQueryKey });
      }
    },
  });

  return (
    <SecurityLayout
      title="Xác minh email của bạn"
      description="Một bước nhỏ để bảo vệ tài khoản và bắt đầu thực hành cùng EduSky."
      icon={<MailCheck size={29} />}
    >
      {!action.loaded ? (
        <LoadingState label="Đang kiểm tra liên kết…" />
      ) : confirm.isSuccess ? (
        <div className="security-result">
          <CheckCircle2 size={38} />
          <h2>Email đã được xác minh</h2>
          <p>
            Địa chỉ email trong liên kết đã được xác nhận. Bạn có thể tiếp tục
            hành trình học.
          </p>
          <Link
            className="button button-primary"
            href={workspace?.home ?? "/login"}
          >
            {workspace?.title ?? "Đăng nhập"}
            <ArrowRight size={16} />
          </Link>
        </div>
      ) : (
        <>
          <SecurityError error={confirm.error} />
          {action.invalid && (
            <p className="notice" role="alert">
              Liên kết xác minh không hợp lệ. Hãy yêu cầu liên kết mới.
            </p>
          )}
          {action.token ? (
            <div className="security-confirm">
              <h2>Liên kết đã sẵn sàng</h2>
              <p>
                Bấm xác minh để xác nhận địa chỉ email đã nhận liên kết này.
              </p>
              <button
                className="button button-primary"
                onClick={() => confirm.mutate()}
                disabled={confirm.isPending}
              >
                {confirm.isPending ? "Đang xác minh…" : "Xác minh email"}
                <ArrowRight size={16} />
              </button>
            </div>
          ) : auth.isPending ? (
            <LoadingState label="Đang kiểm tra tài khoản…" />
          ) : auth.error ? (
            <SecurityError error={auth.error} />
          ) : auth.user?.emailVerified ? (
            <div className="security-result">
              <CheckCircle2 size={36} />
              <h2>Tài khoản của bạn đã được xác minh</h2>
              <Link className="button button-secondary" href="/account">
                Về tài khoản
              </Link>
            </div>
          ) : auth.user ? (
            <div className="security-confirm">
              <h2>Nhận liên kết xác minh</h2>
              <p>
                Email sẽ được gửi đến{" "}
                <strong className="security-email">{auth.user.email}</strong>.
                Mở liên kết trong email để hoàn tất xác minh.
              </p>
              <VerificationRequest />
            </div>
          ) : (
            <div className="security-confirm">
              <h2>Mở liên kết từ email</h2>
              <p>
                Để xác minh, hãy mở liên kết trong email mới nhất. Bạn cũng có
                thể đăng nhập để yêu cầu email mới.
              </p>
              <Link
                className="button button-primary"
                href="/login?returnTo=%2Fverify-email"
              >
                Đăng nhập để nhận liên kết
              </Link>
            </div>
          )}
        </>
      )}
    </SecurityLayout>
  );
}
