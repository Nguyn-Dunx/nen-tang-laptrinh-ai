"use client";

import {
  ArrowUpRight,
  BookOpen,
  Code2,
  Newspaper,
  LogOut,
  Menu,
  X,
  Route,
  GraduationCap,
  UserRound,
  NotebookPen,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SkyMark } from "./sky-mark";
import { useState } from "react";
import { useAuth } from "@/features/auth/use-auth";
import { isInArea, roleWorkspaces } from "@/features/auth/role-workspace";

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  active: boolean;
};

export function SiteHeader() {
  const pathname = usePathname();
  const [expandedAt, setExpandedAt] = useState<string | null>(null);
  const [logoutError, setLogoutError] = useState(false);
  const auth = useAuth();
  const expanded = expandedAt === pathname;
  const role = auth.user?.role;
  const workspace = role && roleWorkspaces[role];
  const authorDesk =
    (role === "AUTHOR" || role === "ADMIN") && isInArea(pathname, "/author");
  const adminDesk = role === "ADMIN" && isInArea(pathname, "/admin");
  const learningLinks: NavItem[] = [
    ...(!role
      ? [
          {
            href: "/",
            label: "Trang chủ",
            icon: GraduationCap,
            active: pathname === "/",
          },
        ]
      : []),
    {
      href: "/courses",
      label: "Khóa học",
      icon: BookOpen,
      active: isInArea(pathname, "/courses"),
    },
    {
      href: "/roadmaps",
      label: "Lộ trình",
      icon: Route,
      active: isInArea(pathname, "/roadmaps"),
    },
    {
      href: "/practice",
      label: "Thực hành",
      icon: Code2,
      active:
        isInArea(pathname, "/practice") ||
        isInArea(pathname, "/exercises") ||
        isInArea(pathname, "/playground"),
    },
    {
      href: "/blog",
      label: "Blog",
      icon: Newspaper,
      active: isInArea(pathname, "/blog"),
    },
    ...(role
      ? [
          {
            href: "/dashboard",
            label: "Góc học tập",
            icon: GraduationCap,
            active: isInArea(pathname, "/dashboard"),
          },
        ]
      : []),
  ];
  const roleLink: NavItem | null =
    role === "AUTHOR"
      ? {
          href: "/author",
          label: "Bàn biên soạn",
          icon: NotebookPen,
          active: authorDesk,
        }
      : role === "ADMIN"
        ? {
            href: "/admin/courses",
            label: "Quản trị",
            icon: ShieldCheck,
            active: adminDesk,
          }
        : null;
  const editor = pathname === "/blog/editor";
  const links =
    roleLink && (authorDesk || adminDesk || editor)
      ? [
          roleLink,
          ...(authorDesk && role === "ADMIN"
            ? [
                {
                  href: "/author",
                  label: "Bàn biên soạn",
                  icon: NotebookPen,
                  active: true,
                },
              ]
            : []),
          {
            href: "/blog/editor",
            label: "Biên tập Blog",
            icon: Newspaper,
            active: editor,
          },
          {
            href: "/courses",
            label: "Xem khu học",
            icon: BookOpen,
            active: false,
          },
        ]
      : [...learningLinks, ...(roleLink ? [roleLink] : [])];

  return (
    <header
      className="site-header"
      data-workspace={authorDesk ? "author" : adminDesk ? "admin" : "learning"}
    >
      <div className="header-inner">
        <div className="header-identity">
          <Link
            href={workspace?.home ?? "/"}
            className="brand"
            aria-label={`EduSky — ${workspace?.title ?? "Trang chủ"}`}
          >
            <SkyMark />
            <span>
              Edu<span className="sky-word">Sky</span>
            </span>
          </Link>
          {workspace && (
            <span className="header-role" data-role={role}>
              {workspace.label}
            </span>
          )}
        </div>
        <nav className="desktop-nav" aria-label="Điều hướng chính">
          {links.map(({ href, label, active }) => (
            <Link
              key={href}
              href={href}
              className={active ? "nav-link active" : "nav-link"}
              aria-current={active ? "page" : undefined}
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="header-actions">
          {auth.isPending ? (
            <span
              className="session-loading"
              aria-label="Đang kiểm tra phiên"
            />
          ) : auth.user ? (
            <>
              <Link
                href="/account"
                className="account-email"
                title={auth.user.email}
                aria-label="Tài khoản của bạn"
              >
                {auth.user.email}
                {!auth.user.emailVerified && (
                  <span
                    className="account-unverified-dot"
                    title="Email chưa xác minh"
                  />
                )}
              </Link>
              <Link
                href="/account"
                className="icon-button account-mobile"
                aria-label="Tài khoản của bạn"
              >
                <UserRound size={19} />
              </Link>
              <button
                className="icon-button"
                aria-label="Đăng xuất"
                disabled={auth.isLoggingOut}
                onClick={async () => {
                  setLogoutError(false);
                  try {
                    await auth.logout();
                  } catch {
                    setLogoutError(true);
                  }
                }}
              >
                <LogOut size={19} />
              </button>
            </>
          ) : (
            <>
              <Link className="login-link" href="/login">
                Đăng nhập
              </Link>
              <Link
                className="button button-primary header-cta"
                href="/register"
              >
                Bắt đầu học <ArrowUpRight size={16} />
              </Link>
            </>
          )}
          <button
            className="icon-button mobile-menu-button"
            aria-label={expanded ? "Đóng điều hướng" : "Mở điều hướng"}
            aria-expanded={expanded}
            aria-controls="mobile-navigation"
            onClick={() => setExpandedAt(expanded ? null : pathname)}
          >
            {expanded ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </div>
      {logoutError && (
        <p className="header-error" role="alert">
          Đăng xuất chưa thành công. Hãy thử lại.
        </p>
      )}
      {expanded && (
        <nav
          id="mobile-navigation"
          className="mobile-nav"
          aria-label="Điều hướng trên điện thoại"
        >
          {workspace && <p className="mobile-role">{workspace.label}</p>}
          {links.map(({ href, label, icon: Icon, active }) => (
            <Link
              href={href}
              key={href}
              aria-current={active ? "page" : undefined}
              onClick={() => setExpandedAt(null)}
            >
              <Icon size={18} aria-hidden="true" />
              {label}
            </Link>
          ))}
          {auth.user && (
            <Link href="/account" onClick={() => setExpandedAt(null)}>
              <UserRound size={18} />
              Tài khoản
            </Link>
          )}
        </nav>
      )}
    </header>
  );
}
