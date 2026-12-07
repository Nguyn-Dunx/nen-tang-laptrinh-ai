import type { Metadata } from "next";
import { AccountProfile } from "@/features/auth/account-profile";

export const metadata: Metadata = {
  title: "Tài khoản của bạn",
  robots: { index: false, follow: false },
};
export default function AccountPage() {
  return <AccountProfile />;
}
