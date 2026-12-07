import type { Account } from "@/lib/api/types";

export const roleWorkspaces = {
  LEARNER: { label: "Học viên", home: "/dashboard", title: "Góc học tập" },
  AUTHOR: { label: "Tác giả", home: "/author", title: "Bàn biên soạn" },
  ADMIN: {
    label: "Quản trị viên",
    home: "/admin/courses",
    title: "Quản trị khóa học",
  },
} as const satisfies Record<
  Account["role"],
  { label: string; home: string; title: string }
>;

export function isInArea(pathname: string, area: string) {
  return pathname === area || pathname.startsWith(`${area}/`);
}

export function safeReturnTo(value: string | null) {
  if (
    !value?.startsWith("/") ||
    value.startsWith("//") ||
    /[\\\u0000-\u001f\u007f]/.test(value)
  )
    return null;
  const destination = new URL(value, "https://edusky.local");
  const path = destination.pathname;
  if (
    destination.origin !== "https://edusky.local" ||
    ["/login", "/register", "/api", "/_next"].some((area) =>
      isInArea(path, area),
    )
  )
    return null;
  return path + destination.search + destination.hash;
}

export function signedInDestination(
  role: Account["role"],
  returnTo: string | null,
) {
  const target = safeReturnTo(returnTo);
  const path = target?.split(/[?#]/, 1)[0] ?? "";
  if (
    target &&
    !(isInArea(path, "/author") && role === "LEARNER") &&
    !(isInArea(path, "/admin") && role !== "ADMIN")
  ) {
    return target;
  }
  return roleWorkspaces[role].home;
}
