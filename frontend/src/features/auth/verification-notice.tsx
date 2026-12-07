"use client";

import { ArrowRight, Mail } from "lucide-react";
import Link from "next/link";
import { useAuth } from "./use-auth";
import "./auth-security.css";

export function VerificationNotice() {
  const { user } = useAuth();
  if (!user || user.emailVerified) return null;

  return (
    <aside className="verification-notice" aria-label="Xác minh địa chỉ email">
      <Mail size={20} aria-hidden="true" />
      <strong>Email tài khoản chưa được xác minh</strong>
      <Link className="text-link" href="/verify-email">
        Xác minh email <ArrowRight size={16} />
      </Link>
    </aside>
  );
}
