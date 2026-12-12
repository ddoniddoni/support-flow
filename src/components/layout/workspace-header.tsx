"use client";

import {
  Activity,
  Clock3,
  BookOpen,
  ThumbsUp,
  BarChart3,
  Inbox,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  Headset,
  Plus,
  ShieldAlert,
  UsersRound,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import { NotificationBell } from "@/features/notifications/notification-bell";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLayoutEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LogoutButton } from "@/features/auth/components/logout-button";
import { cn } from "@/lib/utils";
import { roleLabels } from "@/lib/domain-labels";
import type { Tables } from "@/types/database";
import { ThemeToggle } from "./theme-toggle";
import {
  sidebarCookieName,
  sidebarStorageKey,
  sidebarWidths,
  type SidebarMode,
} from "./workspace-sidebar-state";

type WorkspaceHeaderProps = {
  initialSidebarMode?: SidebarMode;
  profile: Pick<Tables<"profiles">, "id" | "email" | "name" | "role">;
};

type NavItem = {
  href: string;
  icon: LucideIcon;
  label: string;
  match?: (pathname: string) => boolean;
};

type NavGroup = {
  label: string;
  items: NavItem[];
};

const sidebarActionButtonClass =
  "border-sidebar-border bg-transparent text-sidebar-foreground shadow-none hover:bg-sidebar-accent hover:text-sidebar-accent-foreground dark:border-sidebar-border dark:bg-transparent dark:text-sidebar-foreground dark:hover:bg-sidebar-accent";

const inboxMatch = (pathname: string) =>
  pathname === "/tickets" ||
  (pathname.startsWith("/tickets/") &&
    pathname !== "/tickets/new" &&
    !pathname.startsWith("/tickets/ai-review"));

function getNavGroups(role: Tables<"profiles">["role"]): NavGroup[] {
  if (role === "customer") {
    return [{
      label: "문의",
      items: [
        { href: "/tickets", icon: Inbox, label: "내 문의", match: inboxMatch },
        { href: "/tickets/new", icon: Plus, label: "문의 등록", match: (pathname) => pathname === "/tickets/new" },
      ],
    }];
  }

  const isAdmin = role === "admin";
  const work: NavItem[] = [
    { href: "/dashboard", icon: LayoutDashboard, label: isAdmin ? "운영 현황" : "내 처리 현황", match: (pathname) => pathname === "/dashboard" },
    { href: "/tickets", icon: Inbox, label: isAdmin ? "문의함" : "내 배정 문의", match: inboxMatch },
    { href: "/tickets/ai-review", icon: ShieldAlert, label: "AI 검토", match: (pathname) => pathname.startsWith("/tickets/ai-review") },
  ];
  const insights: NavItem[] = [
    { href: "/reports", icon: BarChart3, label: "리포트", match: (pathname) => pathname === "/reports" },
  ];
  const settings: NavItem[] = [];

  if (isAdmin) {
    insights.push(
      { href: "/admin/feedback", icon: ThumbsUp, label: "고객 만족도" },
      { href: "/admin/agents", icon: Headset, label: "상담원 현황", match: (pathname) => pathname.startsWith("/admin/agents") },
    );
    settings.push(
      { href: "/admin/response-policy", icon: Clock3, label: "응답 목표" },
      { href: "/admin/templates", icon: BookOpen, label: "답변 템플릿" },
      { href: "/admin/users", icon: UsersRound, label: "사용자 관리", match: (pathname) => pathname.startsWith("/admin/users") },
    );
  }
  settings.push({ href: "/settings/rules", icon: Workflow, label: "운영 규칙", match: (pathname) => pathname.startsWith("/settings") });

  return [
    { label: "업무", items: work },
    { label: "분석", items: insights },
    { label: "설정", items: settings },
  ];
}

function getWorkspaceHomeHref(role: Tables<"profiles">["role"]) {
  return role === "customer" ? "/tickets/new" : role === "agent" ? "/tickets" : "/dashboard";
}

function WorkspaceLogo({
  href,
  mode,
}: {
  href: string;
  mode: SidebarMode;
}) {
  const isCompact = mode === "compact";

  return (
    <Link
      className={cn(
        "flex min-w-0 items-center gap-2 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-sidebar-ring/40",
        isCompact && "justify-center",
      )}
      href={href}
      aria-label="워크스페이스 홈으로 이동"
      title={isCompact ? "SupportFlow" : undefined}
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground">
        <Activity className="size-4" aria-hidden="true" />
      </span>
      <span className={cn("min-w-0", isCompact && "sr-only")}>
        <span className="block truncate text-sm font-semibold text-sidebar-foreground">
          SupportFlow
        </span>
        <span className="block truncate text-xs text-sidebar-foreground/60">
          지원팀 워크스페이스
        </span>
      </span>
    </Link>
  );
}

function NavLink({
  item,
  mode,
  pathname,
}: {
  item: NavItem;
  mode: SidebarMode;
  pathname: string;
}) {
  const Icon = item.icon;
  const isActive = item.match ? item.match(pathname) : pathname === item.href;
  const isCompact = mode === "compact";

  return (
    <Link
      className={cn(
        "flex h-9 items-center gap-2.5 rounded-md px-2.5 text-sm font-medium text-sidebar-foreground/80 transition-[background-color,color,box-shadow] hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-sidebar-ring/35",
        isCompact && "justify-center px-0",
        isActive && "bg-card text-foreground shadow-xs ring-1 ring-sidebar-border dark:bg-sidebar-accent dark:text-sidebar-accent-foreground dark:ring-0",
      )}
      aria-current={isActive ? "page" : undefined}
      href={item.href}
      title={isCompact ? item.label : undefined}
      aria-label={isCompact ? item.label : undefined}
    >
      <Icon className={cn("size-4 shrink-0", isActive ? "text-primary" : "text-sidebar-foreground/60")} aria-hidden="true" />
      <span className={cn("truncate", isCompact && "sr-only")}>
        {item.label}
      </span>
    </Link>
  );
}

function MobileNavLink({
  item,
  pathname,
}: {
  item: NavItem;
  pathname: string;
}) {
  const Icon = item.icon;
  const isActive = item.match ? item.match(pathname) : pathname === item.href;

  return (
    <Link
      className={cn(
        "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-sidebar-ring/35",
        isActive && "bg-card text-foreground shadow-xs ring-1 ring-sidebar-border dark:bg-sidebar-accent dark:text-sidebar-accent-foreground dark:ring-0",
      )}
      aria-current={isActive ? "page" : undefined}
      href={item.href}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      {item.label}
    </Link>
  );
}

function ProfileBlock({
  mode,
  profile,
}: {
  mode: SidebarMode;
  profile: Pick<Tables<"profiles">, "id" | "email" | "name" | "role">;
}) {
  if (mode === "compact") {
    return (
      <div
        className="flex size-9 items-center justify-center rounded-md border border-sidebar-border bg-card text-xs font-semibold text-sidebar-foreground dark:bg-sidebar-accent"
        title={`${profile.name} · ${roleLabels[profile.role]}`}
      >
        {profile.name.slice(0, 1)}
      </div>
    );
  }

  return (
    <div className="min-w-0 rounded-md border border-sidebar-border bg-card p-2.5 dark:bg-sidebar-accent">
      <div className="flex items-center justify-between gap-2">
        <p className="min-w-0 truncate text-sm font-medium text-sidebar-foreground">
          {profile.name}
        </p>
        <Badge variant="neutral">
          {roleLabels[profile.role]}
        </Badge>
      </div>
      <p className="mt-1 truncate text-xs text-sidebar-foreground/60">
        {profile.email}
      </p>
    </div>
  );
}

function getNextSidebarMode(mode: SidebarMode): SidebarMode {
  if (mode === "expanded") {
    return "compact";
  }

  if (mode === "compact") {
    return "hidden";
  }

  return "expanded";
}

function getSidebarToggleLabel(mode: SidebarMode) {
  if (mode === "expanded") {
    return "사이드바 간략히 보기";
  }

  if (mode === "compact") {
    return "사이드바 숨기기";
  }

  return "사이드바 펼치기";
}

function SidebarToggleIcon({ mode }: { mode: SidebarMode }) {
  if (mode === "expanded") {
    return <PanelLeftClose className="size-4" aria-hidden="true" />;
  }

  if (mode === "compact") {
    return (
      <PanelLeftOpen className="size-4 rotate-180" aria-hidden="true" />
    );
  }

  return <PanelLeftOpen className="size-4" aria-hidden="true" />;
}

function persistSidebarMode(mode: SidebarMode) {
  try {
    window.localStorage.setItem(sidebarStorageKey, mode);
  } catch {
    // Storage can be blocked; the server-readable cookie remains authoritative.
  }
  document.cookie = `${sidebarCookieName}=${mode}; path=/; max-age=31536000; samesite=lax`;
}

function setWorkspaceSidebarWidth(mode: SidebarMode) {
  const width = sidebarWidths[mode];

  document.documentElement.style.setProperty(
    "--workspace-sidebar-width",
    width,
  );
  document
    .querySelector<HTMLElement>("[data-workspace-main]")
    ?.style.setProperty("--workspace-sidebar-width", width);
}

export function WorkspaceHeader({
  initialSidebarMode = "expanded",
  profile,
}: WorkspaceHeaderProps) {
  const pathname = usePathname();
  const navGroups = getNavGroups(profile.role);
  const navItems = navGroups.flatMap((group) => group.items);
  const workspaceHomeHref = getWorkspaceHomeHref(profile.role);
  // Match the server-rendered layout on the first client render.
  const [sidebarMode, setSidebarMode] = useState<SidebarMode>(initialSidebarMode);
  const isCompact = sidebarMode === "compact";
  const isHidden = sidebarMode === "hidden";
  const sidebarToggleLabel = getSidebarToggleLabel(sidebarMode);

  useLayoutEffect(() => {
    setWorkspaceSidebarWidth(sidebarMode);
    persistSidebarMode(sidebarMode);
  }, [sidebarMode]);

  function toggleSidebarMode() {
    setSidebarMode((currentMode) => getNextSidebarMode(currentMode));
  }

  return (
    <>
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-sidebar-border bg-sidebar py-3 text-sidebar-foreground transition-[width,transform,padding] duration-200 lg:flex",
          sidebarMode === "expanded" && "w-64 px-3",
          sidebarMode === "compact" && "w-[4.5rem] px-2",
          sidebarMode === "hidden" && "w-64 -translate-x-full px-3",
        )}
      >
        <div
          className={cn(
            "flex items-center gap-2",
            isCompact ? "justify-center" : "justify-between",
          )}
        >
          <WorkspaceLogo href={workspaceHomeHref} mode={sidebarMode} />
          <div className={cn("flex items-center gap-1", isCompact && "hidden")}>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              aria-label={sidebarToggleLabel}
              title={sidebarToggleLabel}
              onClick={toggleSidebarMode}
            >
              <SidebarToggleIcon mode={sidebarMode} />
            </Button>
          </div>
        </div>

        {isCompact ? (
          <div className="mt-3 grid gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="mx-auto text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              aria-label={sidebarToggleLabel}
              title={sidebarToggleLabel}
              onClick={toggleSidebarMode}
            >
              <SidebarToggleIcon mode={sidebarMode} />
            </Button>
          </div>
        ) : null}

        <nav className="mt-5 grid content-start gap-4 overflow-y-auto" aria-label="워크스페이스 메뉴">
          {navGroups.map((group, index) => (
            <div key={group.label} className="grid gap-0.5">
              {isCompact ? (
                index > 0 ? <span className="mx-auto mb-1 h-px w-6 bg-sidebar-border" aria-hidden="true" /> : null
              ) : (
                <p className="px-2.5 pb-1 text-xs font-medium text-sidebar-foreground/55">{group.label}</p>
              )}
              {group.items.map((item) => (
                <NavLink
                  item={item}
                  key={item.href}
                  mode={sidebarMode}
                  pathname={pathname}
                />
              ))}
            </div>
          ))}
        </nav>

        <div
          className={cn(
            "mt-auto grid gap-3",
            isCompact && "justify-items-center",
          )}
        >
          <NotificationBell profileId={profile.id} compact={isCompact} />
          <ProfileBlock mode={sidebarMode} profile={profile} />
          <div
            className={cn(
              "grid gap-2",
              isCompact ? "justify-items-center" : "grid-cols-[auto_1fr]",
            )}
          >
            <ThemeToggle className={sidebarActionButtonClass} />
            <LogoutButton
              className={sidebarActionButtonClass}
              showLabel={!isCompact}
              size={isCompact ? "icon" : "default"}
            />
          </div>
        </div>
      </aside>

      {isHidden ? (
        <button
          type="button"
          className="fixed inset-y-0 left-0 z-40 hidden w-9 items-start justify-center border-r border-border bg-background/95 pt-3 text-muted-foreground shadow-xs transition-[background-color,color] hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/30 lg:flex"
          aria-label="사이드바 열기"
          title="사이드바 열기"
          onClick={() => setSidebarMode("expanded")}
        >
          <PanelLeftOpen className="size-4" aria-hidden="true" />
        </button>
      ) : null}

      <header className="sticky top-0 z-30 border-b border-border bg-sidebar px-3 py-2 text-sidebar-foreground lg:hidden">
        <div className="flex items-center justify-between gap-3">
          <WorkspaceLogo href={workspaceHomeHref} mode="expanded" />
          <div className="flex shrink-0 items-center gap-2">
            <NotificationBell profileId={profile.id} compact />
            <ThemeToggle className={sidebarActionButtonClass} />
            <LogoutButton className={sidebarActionButtonClass} showLabel={false} size="icon" />
          </div>
        </div>
        <nav
          className="mt-2 flex gap-1 overflow-x-auto pb-1"
          aria-label="워크스페이스 메뉴"
        >
          {navItems.map((item) => (
            <MobileNavLink item={item} key={item.href} pathname={pathname} />
          ))}
        </nav>
      </header>
    </>
  );
}
