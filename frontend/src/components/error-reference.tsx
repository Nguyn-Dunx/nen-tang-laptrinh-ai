"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { ApiError } from "@/lib/api/client";

export function ErrorReference({ error }: { error: unknown }) {
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  if (!(error instanceof ApiError) || !error.traceId) return null;
  const reference = error.traceId;

  async function copyReference() {
    try {
      await navigator.clipboard.writeText(reference);
      setCopied(true);
      setCopyFailed(false);
    } catch {
      setCopyFailed(true);
    }
  }

  return (
    <div className="error-reference copy-reference">
      <span>
        Mã hỗ trợ <code>{reference}</code>
      </span>
      <button
        type="button"
        className="icon-button"
        aria-label="Sao chép mã hỗ trợ"
        onClick={() => void copyReference()}
      >
        {copied ? <Check size={15} /> : <Copy size={15} />}
      </button>
      <span role="status">
        {copyFailed
          ? "Bạn có thể chọn và sao chép mã ở trên."
          : copied
            ? "Đã sao chép"
            : ""}
      </span>
    </div>
  );
}
