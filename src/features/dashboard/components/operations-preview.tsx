import {
  CheckCircle2,
  ChevronRight,
  Inbox,
  MessageSquareText,
  Send,
  TicketPlus,
} from "lucide-react";
import Link from "next/link";

import { AISentimentChip, AIUrgencyChip, CategoryBadge } from "@/components/common/domain-badges";
import { SignalCard } from "@/components/common/signal-card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { formatTicketNumber } from "@/features/tickets/utils/ticket-detail-format";
import { priorityLabels } from "@/lib/domain-labels";
import { cn } from "@/lib/utils";
import type { Role, TicketPriority } from "@/types/domain";

import type {
  AssigneeWorkloadItem,
  DashboardStats,
  DashboardTicket,
  DistributionItem,
} from "../api/dashboard-api";
import { formatDayDelta } from "../utils/daily-trend";
import { TicketTrendChart } from "./ticket-trend-chart";

const priorityEdgeClassNames: Record<TicketPriority, string> = {
  low: "border-l-transparent",
  medium: "border-l-transparent",
  high: "border-l-warning-line",
  urgent: "border-l-danger",
};

type OperationsPreviewProps = {
  stats: DashboardStats;
  ctaHref?: string;
  ctaLabel?: string;
  emptyHref?: string;
  emptyLabel?: string;
  profileRole?: Role;
  ticketHrefMode?: "detail" | "tickets";
};

function getResolvedRate(stats: DashboardStats) {
  if (!stats.totalTickets) {
    return 0;
  }

  return Math.round((stats.resolvedTickets / stats.totalTickets) * 100);
}

function AIStatusBadges({ ticket }: { ticket: DashboardTicket }) {
  const urgent = ticket.ai_urgency === "high" || ticket.ai_urgency === "critical";
  if (!ticket.ai_needs_review && ticket.ai_sentiment !== "negative" && !urgent) return null;

  return (
    <div className="flex flex-wrap gap-1.5">
      {ticket.ai_needs_review ? <Badge variant="warning">AI 검토 필요</Badge> : null}
      {ticket.ai_sentiment === "negative" ? <AISentimentChip sentiment={ticket.ai_sentiment} /> : null}
      {urgent && ticket.ai_urgency ? <AIUrgencyChip urgency={ticket.ai_urgency} /> : null}
    </div>
  );
}

const receivedAtFormatter = new Intl.DateTimeFormat("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

function PriorityQueueItem({ href, ticket, showAssignee }: {
  href: string;
  ticket: DashboardTicket;
  showAssignee: boolean;
}) {
  const customerName = ticket.customer?.name ?? "고객";
  return (
    <Link href={href} className={cn("group block border-b border-l-2 border-border p-5 transition-colors last:border-b-0 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring", priorityEdgeClassNames[ticket.priority])}>
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full border border-border bg-muted text-sm font-semibold text-muted-foreground">{customerName.slice(0,1)}</span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs">
            <span className="font-medium text-foreground">{customerName} <span className="ml-1 font-normal text-muted-foreground">고객 문의</span></span>
            <time dateTime={ticket.created_at} className="text-muted-foreground">접수 {receivedAtFormatter.format(new Date(ticket.created_at))}</time>
          </div>
          <h3 className="mt-2 line-clamp-2 break-words text-base font-semibold leading-7 text-foreground group-hover:text-primary">{ticket.title}</h3>
          {ticket.content ? <p className="mt-1 line-clamp-2 whitespace-pre-line break-words text-sm leading-6 text-muted-foreground">{ticket.content}</p> : null}
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 text-info"><MessageSquareText className="size-3.5" aria-hidden="true" />답변 대기</span>
            <span className="font-mono tabular-nums">{formatTicketNumber(ticket.ticket_number)}</span>
            <CategoryBadge category={ticket.category} />
            {ticket.priority === "urgent" || ticket.priority === "high" ? <span className={cn("font-medium", ticket.priority === "urgent" ? "text-danger" : "text-warning")}>우선순위 {priorityLabels[ticket.priority]}</span> : null}
            {showAssignee ? <span>{ticket.assignee?.name ?? "담당자 필요"}</span> : null}
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-3">
            <AIStatusBadges ticket={ticket} />
            <span className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-primary">문의 열기<ChevronRight className="size-3.5" aria-hidden="true" /></span>
          </div>
        </div>
      </div>
    </Link>
  );
}

export function DistributionList({
  filterKey,
  items,
  title,
}: {
  filterKey: "status" | "category";
  items: DistributionItem[];
  title: string;
}) {
  const visible = items.filter((item) => item.count > 0 || filterKey === "status");
  return (
    <div>
      <h3 className="text-xs font-medium text-muted-foreground">{title}</h3>
      <ul className="mt-3 grid gap-1">
        {visible.map((item) => (
          <li key={item.key}>
            <Link
              href={`/tickets?${filterKey}=${item.key}`}
              className="block rounded-md px-2 py-1.5 transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex items-center justify-between gap-3 text-sm">
                <span className="text-foreground">{item.label}</span>
                <span className="text-xs text-muted-foreground tabular-nums">
                  <span className="font-medium text-foreground">{item.count}건</span> · {item.percentage}%
                </span>
              </span>
              <span className="mt-1.5 block h-1.5 rounded-full bg-muted">
                <span className="block h-1.5 rounded-full bg-primary" style={{ width: `${item.percentage}%` }} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function DistributionPanel({ stats }: { stats: DashboardStats }) {
  return (
    <section aria-labelledby="distribution-title" className="min-w-0 rounded-xl border border-border bg-card p-5">
      <h2 id="distribution-title" className="text-base font-semibold">문의 분포</h2>
      <p className="mt-1 text-xs leading-5 text-muted-foreground">전체 {stats.totalTickets}건 기준입니다. 항목을 선택하면 해당 문의만 봅니다.</p>
      <div className="mt-4 grid gap-5">
        <DistributionList filterKey="status" items={stats.statusDistribution} title="답변 상태" />
        <DistributionList filterKey="category" items={stats.categoryDistribution} title="문의 유형" />
      </div>
    </section>
  );
}

function AssigneeManagementPanel({
  isAdmin,
  items,
}: {
  isAdmin: boolean;
  items: AssigneeWorkloadItem[];
}) {
  const maxCount = Math.max(
    ...items.map((item) => item.answerPendingCount),
    1,
  );

  return (
    <div className="rounded-lg border border-border bg-card p-4 shadow-xs">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-foreground">
            {isAdmin ? "상담원 현황" : "내 담당 문의"}
          </p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            {isAdmin
              ? "상담원별 답변 대기 문의를 확인합니다."
              : "내게 배정된 답변 대기 문의입니다."}
          </p>
        </div>
        {isAdmin ? (
          <Link
            className={buttonVariants({ size: "sm", variant: "outline" })}
            href="/admin/agents"
          >
            현황 보기
          </Link>
        ) : null}
      </div>

      <div className="mt-4 grid gap-3">
        {items.length ? (
          items.slice(0, 5).map((item) => {
            const width = `${Math.max(
              Math.round((item.answerPendingCount / maxCount) * 100),
              12,
            )}%`;
            const content = (
              <>
                <div className="flex items-center justify-between gap-3 text-xs">
                  <span className="min-w-0 truncate font-medium text-foreground">
                    {item.label}
                  </span>
                  <span className="shrink-0 text-muted-foreground">
                    {item.answerPendingCount}건
                  </span>
                </div>
                <div className="mt-2 h-2 rounded-full bg-muted">
                  <div
                    className="h-2 rounded-full bg-primary"
                    style={{ width }}
                  />
                </div>
                <p className="mt-1 truncate text-xs text-muted-foreground">
                  주의 {item.needsReviewCount}건 · 긴급 {item.urgentCount}건
                </p>
              </>
            );

            return isAdmin ? (
              <Link
                key={item.key}
                className="block rounded-md p-2 transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/30"
                href="/admin/agents"
              >
                {content}
              </Link>
            ) : (
              <div key={item.key} className="rounded-md p-2">
                {content}
              </div>
            );
          })
        ) : (
          <p className="text-xs leading-5 text-muted-foreground">
            답변 대기 문의가 생기면 담당자별 현황이 표시됩니다.
          </p>
        )}
      </div>
    </div>
  );
}

function EmptyQueue({
  emptyHref,
  emptyLabel,
}: {
  emptyHref?: string;
  emptyLabel?: string;
}) {
  return (
    <div className="grid min-h-56 place-items-center p-6 text-center">
      <div>
        <Inbox className="mx-auto size-8 text-muted-foreground" />
        <p className="mt-3 text-sm font-medium text-foreground">
          응답할 문의가 없습니다
        </p>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">
          새 문의가 접수되면 우선순위와 AI 검토 기준에 따라 표시됩니다.
        </p>
        {emptyHref && emptyLabel ? (
          <Link
            className={buttonVariants({
              className: "mt-4",
              size: "sm",
              variant: "outline",
            })}
            href={emptyHref}
          >
            {emptyLabel}
          </Link>
        ) : null}
      </div>
    </div>
  );
}

export function OperationsPreview({
  ctaHref, ctaLabel = "전체 보기", emptyHref, emptyLabel, profileRole = "agent", stats, ticketHrefMode = "detail",
}: OperationsPreviewProps) {
  const isAdmin = profileRole === "admin";
  const pending = stats.openTickets + stats.inProgressTickets;
  const answeredScope = isAdmin ? "지원팀 전체" : "내가 보낸 답변";
  const metrics = [
    { label: "답변 대기", value: pending, detail: "고객에게 답변이 필요한 문의", icon: Inbox, tone: "info" as const, href: "/tickets?status=answer_pending" },
    { label: "오늘 접수", value: stats.createdToday, detail: formatDayDelta(stats.createdToday, stats.createdYesterday), icon: TicketPlus, tone: "neutral" as const, href: "/tickets?sort=created_desc" },
    { label: "오늘 보낸 답변", value: stats.answeredToday, detail: `${answeredScope} · ${formatDayDelta(stats.answeredToday, stats.answeredYesterday)}`, icon: Send, tone: "neutral" as const, href: "#ticket-trend" },
    { label: "답변 완료", value: stats.resolvedTickets, detail: `${isAdmin ? "전체" : "배정"} ${stats.totalTickets}건 중 ${getResolvedRate(stats)}%`, icon: CheckCircle2, tone: "success" as const, href: "/tickets?status=resolved" },
  ];
  const actions = [
    { label: "AI 검토가 필요한 답변 대기", count: stats.reviewRequiredTickets, href: "/tickets?status=answer_pending&ai_review=yes", tone: "text-warning" },
    { label: "긴급 우선순위 문의", count: stats.urgentTickets, href: "/tickets?priority=urgent", tone: "text-danger" },
    ...(isAdmin ? [{ label: "담당자 없는 답변 대기", count: stats.unassignedActiveTickets, href: "/tickets?status=answer_pending&assignee=unassigned", tone: "text-warning" }] : []),
  ];
  return (
    <div className="grid gap-5">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4" aria-label="문의 처리 지표">
        {metrics.map(metric => <Link key={metric.label} href={metric.href} className="rounded-xl transition-shadow hover:ring-2 hover:ring-primary/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><SignalCard size="lg" label={metric.label} value={`${metric.value}건`} description={metric.detail} icon={metric.icon} tone={metric.tone} /></Link>)}
      </div>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
        <section aria-label="응답할 문의" className="min-w-0 overflow-hidden rounded-xl border border-border bg-card">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-5">
            <div><h2 className="text-lg font-semibold">응답할 문의 <span className="ml-1 text-primary tabular-nums">{pending}건</span></h2><p className="mt-1 text-sm text-muted-foreground">AI 검토 필요 · AI 긴급도 · 우선순위 순으로 확인하세요.</p></div>
            {ctaHref ? <Link className={buttonVariants({variant:"outline"})} href={ctaHref}>{ctaLabel}</Link> : null}
          </div>
          {stats.recentTickets.length ? <>
            {stats.recentTickets.map(ticket => <PriorityQueueItem key={ticket.id} href={ticketHrefMode === "detail" ? `/tickets/${ticket.id}` : "/tickets"} ticket={ticket} showAssignee={isAdmin} />)}
            <p className="border-t border-border bg-muted/20 px-5 py-3 text-xs text-muted-foreground">답변 대기 {pending}건 중 우선 확인할 {stats.recentTickets.length}건을 표시합니다.</p>
          </> : <EmptyQueue emptyHref={emptyHref} emptyLabel={emptyLabel} />}
        </section>
        <aside className="grid gap-4">
          <section className="rounded-xl border border-border bg-card p-5"><h2 className="text-base font-semibold">확인할 항목</h2><p className="mt-1 text-xs leading-5 text-muted-foreground">항목을 선택하면 해당 문의만 볼 수 있습니다.</p><div className="mt-4 grid gap-2">{actions.map(action => <Link key={action.label} href={action.href} className="flex items-center justify-between gap-3 rounded-lg bg-muted/30 p-3 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><span className="text-sm leading-6">{action.label}</span><span className={cn("shrink-0 text-lg font-semibold tabular-nums",action.count ? action.tone : "text-muted-foreground")}>{action.count}건</span></Link>)}</div></section>
          {isAdmin ? <AssigneeManagementPanel isAdmin items={stats.assigneeWorkload} /> : <p className="px-2 text-xs leading-6 text-muted-foreground">모든 지표와 문의는 현재 본인에게 배정된 범위입니다. 새 배정과 고객 메시지는 알림에서 확인할 수 있습니다.</p>}
        </aside>
      </div>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <TicketTrendChart items={stats.dailyTrend} scopeLabel={isAdmin ? "날짜별 새 문의와 지원팀이 보낸 고객 답변 수입니다." : "내게 배정된 새 문의와 내가 보낸 고객 답변 수입니다."} />
        <DistributionPanel stats={stats} />
      </div>
    </div>
  );
}
