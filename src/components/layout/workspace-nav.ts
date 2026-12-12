import {
  BarChart3,
  BookOpen,
  Clock3,
  Headset,
  Inbox,
  LayoutDashboard,
  Plus,
  ShieldAlert,
  ThumbsUp,
  UsersRound,
  Workflow,
  type LucideIcon,
} from "lucide-react";

import type { Role } from "@/types/domain";

/** Menu shared by the sidebar, the mobile nav and the command palette. */
export type NavItem = {
  href: string;
  icon: LucideIcon;
  label: string;
  match?: (pathname: string) => boolean;
};

export type NavGroup = {
  label: string;
  items: NavItem[];
};

const inboxMatch = (pathname: string) =>
  pathname === "/tickets" ||
  (pathname.startsWith("/tickets/") &&
    pathname !== "/tickets/new" &&
    !pathname.startsWith("/tickets/ai-review"));

export function getNavGroups(role: Role): NavGroup[] {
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

