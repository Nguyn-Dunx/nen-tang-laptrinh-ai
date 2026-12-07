import type { Metadata } from "next";
import { VerifyEmail } from "@/features/auth/verify-email";

export const metadata: Metadata = {
  title: "Xác minh email",
  robots: { index: false, follow: false },
};
export default function VerifyEmailPage() {
  return <VerifyEmail />;
}
