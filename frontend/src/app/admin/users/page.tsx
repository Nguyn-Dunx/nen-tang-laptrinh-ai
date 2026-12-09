import type { Metadata } from "next";
import { AdminUsers } from "@/features/admin/admin-users";

export const metadata: Metadata = { title: "Người dùng & Phân quyền" };

export default function AdminUsersPage() {
  return <AdminUsers />;
}
