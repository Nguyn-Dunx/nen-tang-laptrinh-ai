"use client";

import { Copy } from "lucide-react";
import { useState, type ReactNode } from "react";
import styles from "./markdown-code-block.module.css";

export function MarkdownCodeBlock({
  children,
  code,
}: {
  children: ReactNode;
  code: string;
}) {
  const [message, setMessage] = useState("");

  async function copy() {
    setMessage("");
    try {
      await navigator.clipboard.writeText(code);
      setMessage("Đã sao chép mã.");
    } catch {
      setMessage("Không thể sao chép. Hãy chọn và sao chép mã thủ công.");
    }
  }

  return (
    <div className={styles.block}>
      <div className={styles.actions}>
        <button
          className="button button-secondary"
          type="button"
          onClick={copy}
        >
          <Copy size={15} aria-hidden="true" /> Sao chép mã
        </button>
        <span role="status">{message}</span>
      </div>
      <pre>{children}</pre>
    </div>
  );
}
