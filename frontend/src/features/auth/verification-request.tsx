"use client";

import { useMutation } from "@tanstack/react-query";
import { CheckCircle2, Mail } from "lucide-react";
import { api } from "@/lib/api/client";
import { SecurityError } from "./security-error";

export function VerificationRequest() {
  const request = useMutation({
    mutationFn: () => api.post<void>("/auth/email-verification/request"),
  });

  return (
    <div className="verification-request">
      {request.isSuccess && (
        <div className="security-success" role="status">
          <CheckCircle2 size={20} />
          <div>
            <strong>Đã tiếp nhận yêu cầu xác minh</strong>
            <p>
              Kiểm tra hộp thư và thư rác. Nếu yêu cầu email mới, hãy mở liên
              kết trong email mới nhất.
            </p>
          </div>
        </div>
      )}
      <SecurityError error={request.error} />
      <button
        className="button button-primary"
        disabled={request.isPending}
        onClick={() => request.mutate()}
      >
        <Mail size={17} />
        {request.isPending
          ? "Đang gửi yêu cầu…"
          : request.isSuccess
            ? "Gửi lại email xác minh"
            : "Gửi email xác minh"}
      </button>
    </div>
  );
}
