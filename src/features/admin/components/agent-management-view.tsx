"use client";

import { ArrowRight, UsersRound } from "lucide-react";
import Link from "next/link";

import { AISuggestionChip } from "@/components/common/ai-suggestion";
import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/error-state";
import { PageHeader, PageShell } from "@/components/common/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatShortDateTime } from "@/lib/format-date";
import { cn } from "@/lib/utils";
import type { Tables } from "@/types/database";

import type { AgentManagementRow } from "../api/agent-management-api";
import { useAgentManagement } from "../hooks/use-agent-management";

type AgentManagementViewProps = {
  profile: Pick<Tables<"profiles">, "id" | "email" | "name" | "role">;
};

function getAgentTicketsHref(agent: AgentManagementRow) {
  return `/tickets?status=${agent.answerPendingCount > 0 ? "answer_pending" : "all"}&assignee=${agent.id}`;
}

function AgentManagementSkeleton() {
  return (
    <div className="grid gap-4" role="status" aria-label="상담원 현황 불러오는 중">
      <div className="grid gap-3 sm:grid-cols-3">
        {Array.from({ length: 3 }, (_, index) => <Skeleton key={index} className="h-20 rounded-xl" />)}
      </div>
      <Skeleton className="h-72 rounded-xl" />
    </div>
  );
}

function SummaryTile({ label, value, children, tone = "default" }: {
  label: string;
  value: number;
  children?: React.ReactNode;
  tone?: "default" | "warning";
}) {
  return (
    <div className={cn("flex items-end justify-between gap-3 rounded-xl border p-4", tone === "warning" ? "border-warning-line bg-warning-soft" : "border-border bg-card")}>
      <div>
        <p className={cn("text-sm", tone === "warning" ? "text-warning" : "text-muted-foreground")}>{label}</p>
        <p className={cn("mt-1 text-2xl font-semibold tabular-nums", tone === "warning" && "text-warning")}>
          {value}<span className="ml-1 text-sm font-normal">건</span>
        </p>
      </div>
      {children}
    </div>
  );
}

/**
 * Pending work as one bar per agent, all on the same scale, so the busiest
 * agent is visible at a glance. Urgent tickets sit at the start of the bar in
 * the signal color; the count is always printed next to it.
 */
function WorkloadBar({ agent, scale }: { agent: AgentManagementRow; scale: number }) {
  const urgent = agent.urgentCount;
  const other = Math.max(0, agent.answerPendingCount - urgent);
  const share = (count: number) => `${(count / scale) * 100}%`;
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-2.5 min-w-0 flex-1 gap-0.5" aria-hidden="true">
        {urgent > 0 ? <span className={cn("h-full bg-chart-5", other === 0 ? "rounded-r" : "")} style={{ width: share(urgent) }} /> : null}
        {other > 0 ? <span className="h-full rounded-r bg-chart-1" style={{ width: share(other) }} /> : null}
        {agent.answerPendingCount === 0 ? <span className="h-full w-full rounded-sm bg-muted" /> : null}
      </div>
      <p className="w-24 shrink-0 text-sm">
        <span className="font-mono font-semibold tabular-nums">{agent.answerPendingCount}</span>건
        {urgent > 0 ? <span className="ml-1.5 text-danger">긴급 <span className="font-mono tabular-nums">{urgent}</span></span> : null}
      </p>
    </div>
  );
}

function AgentRow({ agent, scale }: { agent: AgentManagementRow; scale: number }) {
  return (
    <li
      aria-label={`${agent.name}: 답변 대기 ${agent.answerPendingCount}건, 긴급 ${agent.urgentCount}건, 이번 주 완료 ${agent.completedThisWeekCount}건`}
      className="grid gap-3 px-4 py-4 sm:px-5 lg:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_6rem_8rem_auto] lg:items-center lg:gap-6"
    >
      <div className="flex min-w-0 items-center gap-3">
        <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-info-soft text-sm font-semibold text-info">
          {agent.name.slice(0, 1).toUpperCase()}
        </span>
        <div className="min-w-0">
          <p className="truncate font-medium text-foreground">{agent.name}</p>
          <p className="truncate text-xs text-muted-foreground">{agent.email}</p>
        </div>
      </div>
      <div className="grid gap-1.5">
        <WorkloadBar agent={agent} scale={scale} />
        {agent.needsReviewCount > 0 ? (
          <AISuggestionChip className="w-fit">AI 검토 대기 <span className="font-mono tabular-nums">{agent.needsReviewCount}</span></AISuggestionChip>
        ) : null}
      </div>
      <p className="text-sm text-muted-foreground lg:text-right">
        <span className="lg:hidden">이번 주 완료 </span>
        <span className="font-mono font-medium text-foreground tabular-nums">{agent.completedThisWeekCount}</span>건
      </p>
      <p className="text-sm text-muted-foreground lg:text-right">
        <span className="lg:hidden">최근 변경 </span>
        {agent.latestActivityAt ? <time dateTime={agent.latestActivityAt} className="font-mono tabular-nums">{formatShortDateTime(agent.latestActivityAt)}</time> : "기록 없음"}
      </p>
      <Link
        aria-label={`${agent.name} ${agent.answerPendingCount > 0 ? "답변 대기" : "배정"} 문의 보기`}
        className={buttonVariants({ size: "sm", variant: "outline", className: "w-fit gap-1.5" })}
        href={getAgentTicketsHref(agent)}
      >
        {agent.answerPendingCount > 0 ? "답변 대기" : "배정 문의"} <ArrowRight className="size-3.5" aria-hidden="true" />
      </Link>
    </li>
  );
}

export function AgentManagementView({ profile }: AgentManagementViewProps) {
  const agentsQuery = useAgentManagement({ profile });
  const data = agentsQuery.data;
  const assignedPending = data ? data.summary.totalAnswerPendingCount - data.summary.unassignedAnswerPendingCount : 0;
  // Bars share one scale; at least 5 so a single ticket does not fill a whole row.
  const scale = data ? Math.max(5, ...data.agents.map((agent) => agent.answerPendingCount)) : 5;

  return (
    <PageShell>
      <PageHeader title="상담원 현황" description="상담원별 답변 대기 업무량과 이번 주 처리 건수입니다. 일이 몰린 상담원이 있으면 문의함에서 담당자를 바꿔 주세요." />

      {agentsQuery.isLoading ? <AgentManagementSkeleton /> : null}

      {agentsQuery.isError ? (
        <ErrorState title="상담원 현황을 불러오지 못했습니다." onRetry={() => void agentsQuery.refetch()} retrying={agentsQuery.isFetching} />
      ) : null}

      {!agentsQuery.isLoading && !agentsQuery.isError && data ? (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <SummaryTile label="상담원에게 배정된 답변 대기" value={assignedPending} />
            <SummaryTile label="담당자가 없는 답변 대기" value={data.summary.unassignedAnswerPendingCount} tone={data.summary.unassignedAnswerPendingCount > 0 ? "warning" : "default"}>
              {data.summary.unassignedAnswerPendingCount > 0 ? (
                <Link href="/tickets?status=answer_pending&assignee=unassigned" className={buttonVariants({ size: "sm", variant: "outline", className: "gap-1.5 bg-card" })}>
                  배정하기 <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              ) : null}
            </SummaryTile>
            <SummaryTile label="AI 검토가 필요한 답변 대기" value={data.summary.totalNeedsReviewCount}>
              {data.summary.totalNeedsReviewCount > 0 ? (
                <Link href="/tickets/ai-review" className={buttonVariants({ size: "sm", variant: "outline", className: "gap-1.5" })}>
                  검토하기 <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              ) : null}
            </SummaryTile>
          </div>

          {data.agents.length ? (
            <section aria-labelledby="agent-list-heading" className="overflow-hidden rounded-xl border border-border bg-card">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5">
                <h2 id="agent-list-heading" className="font-semibold">
                  상담원 <span className="ml-1 font-normal text-muted-foreground"><span className="font-mono tabular-nums">{data.summary.totalAgents}</span>명 · 답변 대기 많은 순</span>
                </h2>
                <ul className="flex items-center gap-4 text-xs text-muted-foreground" aria-label="막대 범례">
                  <li className="flex items-center gap-1.5"><span aria-hidden="true" className="size-2.5 rounded-sm bg-chart-5" />긴급</li>
                  <li className="flex items-center gap-1.5"><span aria-hidden="true" className="size-2.5 rounded-sm bg-chart-1" />그 밖의 답변 대기</li>
                </ul>
              </div>
              <div className="hidden grid-cols-[minmax(0,15rem)_minmax(0,1fr)_6rem_8rem_auto] gap-6 border-b border-border bg-muted/40 px-5 py-2 text-xs font-medium text-muted-foreground lg:grid" aria-hidden="true">
                <span>상담원</span>
                <span>답변 대기</span>
                <span className="text-right">이번 주 완료</span>
                <span className="text-right">최근 변경</span>
                <span className="w-[5.5rem]" />
              </div>
              <ul className="divide-y divide-border">
                {data.agents.map((agent) => <AgentRow key={agent.id} agent={agent} scale={scale} />)}
              </ul>
              <p className="border-t border-border px-4 py-3 text-xs text-muted-foreground sm:px-5">
                답변 대기는 접수됨·처리 중인 문의입니다. 이번 주 완료는 월요일부터 답변 완료로 바뀐 문의입니다.
              </p>
            </section>
          ) : (
            <EmptyState
              title="등록된 상담원이 없습니다"
              description="사용자 관리에서 계정을 추가하거나 상담원 권한을 지정해 주세요."
              action={<Link href="/admin/users" className={buttonVariants({ variant: "outline" })}><UsersRound className="size-4" aria-hidden="true" />사용자 관리</Link>}
            />
          )}
        </>
      ) : null}
    </PageShell>
  );
}
