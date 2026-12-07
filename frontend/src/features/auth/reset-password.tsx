"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { LoadingState } from "@/components/feedback";
import { ApiError, api } from "@/lib/api/client";
import { passwordError } from "./action-token";
import { SecurityError } from "./security-error";
import { SecurityLayout } from "./security-layout";
import { useActionToken } from "./use-action-token";
import { beginSessionChange, updateSessionCache } from "./use-auth";

function RequestReset() {
  const [email, setEmail] = useState("");
  const request = useMutation({
    mutationFn: () =>
      api.post<void>("/auth/password-reset/request", { email: email.trim() }),
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    request.mutate();
  }

  return (
    <form className="security-form" onSubmit={submit}>
      <div className="form-field">
        <label htmlFor="reset-email">Email</label>
        <input
          className="input"
          id="reset-email"
          type="email"
          name="email"
          autoComplete="email"
          placeholder="ban@example.com"
          required
          maxLength={254}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          disabled={request.isPending}
        />
      </div>
      {request.isSuccess && (
        <div className="security-success" role="status">
          <CheckCircle2 size={20} />
          <p>
            Nếu địa chỉ này có tài khoản, liên kết đặt lại mật khẩu sẽ được gửi
            đến hộp thư của bạn. Hãy kiểm tra cả thư rác.
          </p>
        </div>
      )}
      <SecurityError error={request.error} />
      <button
        className="button button-primary"
        type="submit"
        disabled={request.isPending}
      >
        <Mail size={17} />
        {request.isPending ? "Đang gửi yêu cầu…" : "Gửi liên kết đặt lại"}
      </button>
      <p className="field-help">
        Liên kết có hiệu lực trong 30 phút và chỉ dùng một lần. Email mới sẽ
        thay thế liên kết trước đó.
      </p>
    </form>
  );
}

function ConfirmReset({
  token,
  forget,
}: {
  token: string;
  forget: (invalid?: boolean) => boolean;
}) {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [visible, setVisible] = useState(false);
  const [validation, setValidation] = useState("");
  const queryClient = useQueryClient();
  const router = useRouter();
  const confirm = useMutation({
    mutationFn: async () => {
      const revision = beginSessionChange(queryClient);
      await api.post<void>("/auth/password-reset/confirm", { token, password });
      return revision;
    },
    onSuccess: async (revision) => {
      const current = await updateSessionCache(queryClient, null, revision);
      setPassword("");
      setConfirmation("");
      const sameLink = forget();
      if (current && sameLink) router.replace("/login?reset=success");
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === "ACCOUNT_TOKEN_INVALID")
        forget(true);
    },
  });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const error = passwordError(password, confirmation);
    setValidation(error);
    if (!error) confirm.mutate();
  }

  return (
    <form className="security-form" onSubmit={submit}>
      <div className="form-field">
        <label htmlFor="new-password">Mật khẩu mới</label>
        <div className="password-input-wrap">
          <input
            id="new-password"
            name="password"
            className="input"
            type={visible ? "text" : "password"}
            autoComplete="new-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-describedby={
              validation
                ? "new-password-help password-validation"
                : "new-password-help"
            }
            aria-invalid={Boolean(validation)}
            disabled={confirm.isPending}
          />
          <button
            type="button"
            className="password-toggle"
            aria-label={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
            aria-pressed={visible}
            onClick={() => setVisible(!visible)}
          >
            {visible ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
        <p className="field-help" id="new-password-help">
          Dùng từ 15 đến 128 ký tự. Một cụm từ dài thường dễ nhớ hơn.
        </p>
      </div>
      <div className="form-field">
        <label htmlFor="confirm-password">Nhập lại mật khẩu mới</label>
        <input
          id="confirm-password"
          name="confirmation"
          className="input"
          type={visible ? "text" : "password"}
          autoComplete="new-password"
          required
          value={confirmation}
          aria-invalid={Boolean(validation)}
          aria-describedby={validation ? "password-validation" : undefined}
          onChange={(event) => setConfirmation(event.target.value)}
          disabled={confirm.isPending}
        />
      </div>
      {validation && (
        <p className="error-message" role="alert" id="password-validation">
          {validation}
        </p>
      )}
      <SecurityError error={confirm.error} />
      <button
        type="submit"
        className="button button-primary"
        disabled={confirm.isPending}
      >
        {confirm.isPending ? "Đang cập nhật…" : "Lưu mật khẩu mới"}
        <ArrowRight size={17} />
      </button>
      <p className="field-help">
        Sau khi cập nhật, bạn sẽ đăng nhập lại bằng mật khẩu mới.
      </p>
    </form>
  );
}

export function ResetPassword() {
  const action = useActionToken();
  return (
    <SecurityLayout
      title={action.token ? "Chọn mật khẩu mới" : "Lấy lại quyền truy cập"}
      description={
        action.token
          ? "Tạo mật khẩu mới để quay lại không gian học của bạn."
          : "Nhập email tài khoản để nhận liên kết đặt lại mật khẩu."
      }
      icon={<KeyRound size={29} />}
    >
      {!action.loaded ? (
        <LoadingState label="Đang kiểm tra liên kết…" />
      ) : action.token ? (
        <ConfirmReset
          key={action.generation}
          token={action.token}
          forget={action.forget}
        />
      ) : (
        <>
          {action.invalid && (
            <p className="notice" role="status">
              Liên kết không hợp lệ, đã hết hạn hoặc đã được sử dụng. Hãy yêu
              cầu liên kết mới.
            </p>
          )}
          <RequestReset />
          <p className="security-alternate">
            Bạn đã nhớ mật khẩu? <Link href="/login">Đăng nhập</Link>
          </p>
        </>
      )}
    </SecurityLayout>
  );
}
