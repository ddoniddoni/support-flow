"use client";

import { AlertCircle, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo } from "react";

import { EmptyState, EmptyStateAction } from "@/components/common/empty-state";
import { Button, buttonVariants } from "@/components/ui/button";
import { useUnreadTickets } from "@/features/notifications/hooks";
import { cn } from "@/lib/utils";
import type { Tables } from "@/types/database";

import { useAgents } from "../hooks/use-agents";
import { useTickets } from "../hooks/use-tickets";
import { useTicketViewCounts } from "../hooks/use-ticket-view-counts";
import { getInboxViews, parseTicketFilters } from "../utils/inbox-views";
import { BulkAssignableTickets } from "./bulk-assignable-tickets";
import { TicketInboxToolbar, type ParamUpdates } from "./ticket-inbox-toolbar";
import { TicketListTable } from "./ticket-list-table";
import { TicketTableSkeleton } from "./ticket-table-skeleton";

type TicketListViewProps = {
  profile: Pick<Tables<"profiles">, "id" | "role">;
  createdTicketId?: string;
};

const pageTitles = { customer: "내 문의", agent: "내 배정 문의", admin: "문의함" } as const;
const pageDescriptions = {
  customer: "등록한 문의와 지원팀 답변을 확인합니다.",
  agent: "나에게 배정된 문의입니다. 기한이 가까운 문의부터 확인하세요.",
  admin: "모든 고객 문의를 보고 담당자를 배정합니다.",
} as const;

export function TicketListView({ profile, createdTicketId }: TicketListViewProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const role = profile.role;
  const isCustomer = role === "customer";
  const agentsQuery = useAgents(role === "admin");

  const filters = useMemo(
    () => parseTicketFilters(new URLSearchParams(searchParams.toString()), role, isCustomer ? 10 : 15),
    [role, isCustomer, searchParams],
  );
  const viewKeys = useMemo(() => getInboxViews(role).map((view) => view.key), [role]);
  const ticketsQuery = useTickets({ profile, filters });
  const countsQuery = useTicketViewCounts({ profile, keys: viewKeys });
  const data = ticketsQuery.data;
  const unreadQuery = useUnreadTickets(profile.id, data?.tickets.map((ticket) => ticket.id) ?? []);
  const page = filters.page ?? 1;
  const hasTickets = Boolean(data?.tickets.length);
  const hasNarrowing = Array.from(searchParams.keys()).some((key) => !["sort", "page", "created"].includes(key));

  function getHref(updates: ParamUpdates) {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([key, value]) => {
      if (!value || value === "all") params.delete(key);
      else params.set(key, value);
    });
    params.delete("created");
    params.delete("selected");
    const queryString = params.toString();
    return queryString ? `${pathname}?${queryString}` : pathname;
  }

  function updateParams(updates: ParamUpdates, options?: { replace?: boolean }) {
    const href = getHref(updates);
    if (options?.replace) router.replace(href, { scroll: false });
    else router.push(href, { scroll: false });
  }

  const firstRow = data ? (page - 1) * (filters.pageSize ?? 15) + 1 : 0;

  return (
    <div className={cn("mx-auto grid gap-5", isCustomer ? "max-w-6xl px-5 py-8 sm:px-8" : "max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8")}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-foreground">{pageTitles[role]}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{pageDescriptions[role]}</p>
        </div>
        {isCustomer ? (
          <Link className={buttonVariants({ className: "w-full sm:w-auto" })} href="/tickets/new">
            <Plus className="size-4" aria-hidden="true" />
            문의 등록
          </Link>
        ) : null}
      </div>

      {createdTicketId ? (
        <div className="rounded-lg border border-success-line bg-success-soft px-4 py-3 text-sm text-success" role="status">
          {isCustomer ? "문의가 등록되었습니다. 답변이 준비되면 이 목록에서 확인할 수 있습니다." : `문의가 등록되었습니다. 접수 번호: ${createdTicketId}`}
        </div>
      ) : null}

      <TicketInboxToolbar
        role={role}
        searchParams={new URLSearchParams(searchParams.toString())}
        counts={countsQuery.data}
        agents={agentsQuery.data ?? []}
        sort={filters.sort ?? "priority_first"}
        getHref={getHref}
        onUpdate={updateParams}
      />

      {ticketsQuery.isLoading ? <TicketTableSkeleton /> : null}

      {ticketsQuery.isError ? (
        <div className="flex items-start gap-3 rounded-lg border border-danger-line bg-danger-soft p-4 text-sm text-danger">
          <AlertCircle className="mt-0.5 size-4" aria-hidden="true" />
          <div>
            <p className="font-medium">문의 목록을 불러오지 못했습니다.</p>
            <p className="mt-1">네트워크 상태를 확인한 뒤 다시 시도해 주세요.</p>
            <Button type="button" variant="outline" size="sm" className="mt-3" disabled={ticketsQuery.isFetching} onClick={() => void ticketsQuery.refetch()}>
              다시 시도
            </Button>
          </div>
        </div>
      ) : null}

      {!ticketsQuery.isLoading && !ticketsQuery.isError && !hasTickets ? (
        <EmptyState
          title={hasNarrowing ? "조건에 맞는 문의가 없습니다" : isCustomer ? "아직 등록한 문의가 없습니다" : role === "agent" ? "배정된 문의가 없습니다" : "아직 접수된 문의가 없습니다"}
          description={
            hasNarrowing
              ? "보기를 바꾸거나 필터를 지우면 다른 문의를 볼 수 있습니다."
              : isCustomer
                ? "궁금한 점을 남기면 지원팀이 답변해 드립니다."
                : role === "agent"
                  ? "관리자가 문의를 배정하면 여기에 표시됩니다."
                  : "고객이 문의를 등록하면 여기에 표시됩니다."
          }
          action={
            hasNarrowing ? (
              <EmptyStateAction href={pathname}>모든 문의 보기</EmptyStateAction>
            ) : isCustomer ? (
              <EmptyStateAction href="/tickets/new">문의 등록</EmptyStateAction>
            ) : null
          }
        />
      ) : null}

      {!ticketsQuery.isLoading && !ticketsQuery.isError && data && hasTickets ? (
        <div className="grid gap-3">
          {role === "admin" ? (
            <BulkAssignableTickets key={searchParams.toString()} tickets={data.tickets} unreadCounts={unreadQuery.data} />
          ) : (
            <TicketListTable tickets={data.tickets} role={role} unreadCounts={unreadQuery.data} />
          )}
          <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
            <p>
              총 <span className="font-mono tabular-nums">{data.total}</span>건 중{" "}
              <span className="font-mono tabular-nums">
                {firstRow}–{firstRow + data.tickets.length - 1}
              </span>
            </p>
            {data.pageCount > 1 ? (
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" size="icon-sm" disabled={page <= 1} aria-label="이전 페이지" onClick={() => updateParams({ page: page - 1 > 1 ? String(page - 1) : null })}>
                  <ChevronLeft className="size-4" aria-hidden="true" />
                </Button>
                <span className="min-w-14 text-center font-mono tabular-nums">
                  {page} / {data.pageCount}
                </span>
                <Button type="button" variant="outline" size="icon-sm" disabled={page >= data.pageCount} aria-label="다음 페이지" onClick={() => updateParams({ page: String(page + 1) })}>
                  <ChevronRight className="size-4" aria-hidden="true" />
                </Button>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
