"use client";

import Link from "next/link";

import { SelectionCheckbox } from "@/components/ui/selection-checkbox";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  AISentimentChip,
  AIUrgencyChip,
  CategoryBadge,
  PriorityBadge,
  StatusBadge,
} from "@/components/common/domain-badges";
import { ResponseClock } from "@/components/common/response-clock";
import { useResponseTarget } from "../hooks/use-response-target";
import { getCategoryLabel } from "@/lib/domain-labels";
import { cn } from "@/lib/utils";
import type { Tables } from "@/types/database";

import type { TicketListItem } from "../types";
import { formatTicketNumber } from "../utils/ticket-detail-format";

const adminColumnWidths = [
  "w-auto",
  "w-[92px]",
  "w-[80px]",
  "w-[120px]",
  "w-[112px]",
  "w-[92px]",
  "w-[112px]",
  "w-[96px]",
];

const customerColumnWidths = [
  "w-auto",
  "w-[112px]",
  "w-[112px]",
  "w-[112px]",
];

const dateHeaderClassName = "text-right";
const dateCellClassName = "text-right text-[13px] tabular-nums text-muted-foreground";

function formatDate(value: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));
}

function formatShortDateTime(value: string) {
  const date = new Date(value);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");

  return `${month}.${day} ${hours}:${minutes}`;
}


function getAssigneeLabel(ticket: TicketListItem) {
  if (ticket.assignee?.name) {
    return ticket.assignee.name;
  }

  return ticket.status === "resolved" || ticket.status === "closed"
    ? "담당자 없음"
    : "담당자 필요";
}

function AIStatusBadges({ ticket }: { ticket: TicketListItem }) {
  if (ticket.ai_review_decision === "rejected") return <Badge variant="neutral">검토 제외</Badge>;
  if (!ticket.latest_ai_analysis_id) {
    return <span className="text-xs text-muted-foreground">분석 전</span>;
  }
  if (ticket.ai_needs_review) {
    return <Badge variant="warning" className="whitespace-nowrap">검토 필요</Badge>;
  }
  if (ticket.ai_urgency && ticket.ai_urgency !== "low") {
    return <AIUrgencyChip urgency={ticket.ai_urgency} />;
  }
  if (ticket.ai_sentiment) {
    return <AISentimentChip sentiment={ticket.ai_sentiment} />;
  }
  return <span className="text-xs text-muted-foreground">특이사항 없음</span>;
}

/** Thin colored edge on rows whose response window is nearly used up or already overdue. */
function ResponseEdge({ ticket }: { ticket: TicketListItem }) {
  const { tone } = useResponseTarget(ticket);
  if (tone !== "risk" && tone !== "breached") return null;
  return (
    <span
      aria-hidden="true"
      className={cn("absolute inset-y-0 left-0 w-[3px]", tone === "breached" ? "bg-danger" : "bg-warning")}
    />
  );
}

function UnreadIndicator({ count = 0 }: { count?: number }) {
  if (count <= 0) return null;

  const label = `읽지 않은 알림 ${count}개`;

  return (
    <span
      aria-label={label}
      title={label}
      className="inline-flex h-5 shrink-0 items-center gap-1 rounded-full bg-primary/10 px-1.5 text-xs leading-none font-semibold text-primary tabular-nums"
    >
      <span aria-hidden="true" className="size-1.5 rounded-full bg-primary" />
      <span aria-hidden="true">{count > 99 ? "99+" : count}</span>
    </span>
  );
}

function MobileTicketCard({
  href,
  ticket,
  role,
  unreadCounts,
}: {
  href: string;
  ticket: TicketListItem;
  role: Tables<"profiles">["role"];
  unreadCounts?: Map<string, number>;
}) {
  const isCustomer = role === "customer";

  return (
    <Link
      href={href}
      className="relative grid gap-3 overflow-hidden rounded-lg border border-border bg-card p-3 pl-4 shadow-xs"
    >
      {isCustomer ? null : <ResponseEdge ticket={ticket} />}
      <div>
        <div className="flex min-w-0 items-start gap-2">
          <p className="min-w-0 font-medium text-foreground">{ticket.title}</p>
          <span className="flex h-6 shrink-0 items-center">
            <UnreadIndicator count={unreadCounts?.get(ticket.id)} />
          </span>
        </div>
        {isCustomer ? null : (
          <p className="mt-1 font-mono text-xs text-muted-foreground">
            {formatTicketNumber(ticket.ticket_number)}
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {isCustomer ? (
          <StatusBadge status={ticket.status} />
        ) : (
          <>
            <StatusBadge status={ticket.status} />
            <PriorityBadge priority={ticket.priority} />
            <ResponseClock ticket={ticket} />
            <AIStatusBadges ticket={ticket} />
          </>
        )}
        <CategoryBadge category={ticket.category} className="max-w-[4.75rem]" />
      </div>
      <div className="grid gap-1 text-xs text-muted-foreground">
        <p>생성일 {formatDate(ticket.created_at)}</p>
        <p>수정일 {formatDate(ticket.updated_at)}</p>
      </div>
    </Link>
  );
}

export function TicketListTable({
  getTicketHref,
  selectedTicketId,
  selection,
  tickets,
  role,
  unreadCounts,
}: {
  getTicketHref?: (ticketId: string) => string;
  selectedTicketId?: string | null;
  selection?: { ids: string[]; disabled: boolean; onToggle: (id: string) => void; onToggleAll: () => void };
  tickets: TicketListItem[];
  role: Tables<"profiles">["role"];
  unreadCounts?: Map<string, number>;
}) {
  const isCustomer = role === "customer";
  const canSelect = role === "admin" && selection !== undefined;
  const allSelected = tickets.length > 0 && tickets.every(ticket => selection?.ids.includes(ticket.id));
  const isAgent = role === "agent";
  const columnWidths = isCustomer ? customerColumnWidths : isAgent ? ["w-auto", "w-[96px]", "w-[80px]", "w-[128px]", "w-[120px]", "w-[96px]"] : adminColumnWidths;
  const resolveTicketHref =
    getTicketHref ?? ((ticketId: string) => `/tickets/${ticketId}`);

  return (
    <>
      <div className="grid gap-3 md:hidden">
        {tickets.map((ticket) => (
          <div key={ticket.id} className={cn(canSelect && "rounded-lg border border-border bg-card", selection?.ids.includes(ticket.id) && "ring-2 ring-primary/40")}>
            {canSelect ? <div className="flex items-center gap-1 px-2 pt-1"><SelectionCheckbox label={`${formatTicketNumber(ticket.ticket_number)} 선택`} checked={selection.ids.includes(ticket.id)} disabled={selection.disabled} onChange={() => selection.onToggle(ticket.id)} /><span className="text-xs text-muted-foreground">문의 선택</span></div> : null}
            <MobileTicketCard href={resolveTicketHref(ticket.id)} ticket={ticket} role={role} unreadCounts={unreadCounts} />
          </div>
        ))}
      </div>

      <div className="hidden overflow-x-auto rounded-lg border border-border bg-card shadow-xs md:block">
        <Table className={cn("table-fixed", isAgent ? "min-w-[820px]" : "min-w-[960px]")}>
          <colgroup>
            {canSelect ? <col className="w-12" /> : null}
            {columnWidths.map((width, index) => (
              <col key={index} className={width} />
            ))}
          </colgroup>
          <TableHeader>
            <TableRow>
              {canSelect ? <TableHead><SelectionCheckbox label="현재 페이지 전체 선택" checked={allSelected} indeterminate={!allSelected && selection.ids.length > 0} disabled={selection.disabled} onChange={selection.onToggleAll} /></TableHead> : null}
              <TableHead>문의</TableHead>
              <TableHead>답변 상태</TableHead>
              {isCustomer ? null : <TableHead>우선순위</TableHead>}
              {isCustomer ? null : <TableHead title="이번 응답 대기에 적용된 운영시간과 우선순위별 응답 목표입니다.">응답 목표</TableHead>}
              {role === "admin" ? <TableHead>담당자</TableHead> : null}
              {role === "admin" ? <TableHead>태그</TableHead> : null}
              {isCustomer ? null : <TableHead>AI</TableHead>}
              {isCustomer ? <TableHead>카테고리</TableHead> : null}
              <TableHead className={dateHeaderClassName}>업데이트</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {tickets.map((ticket) => (
              <TableRow
                className={cn(
                  (selectedTicketId === ticket.id || (canSelect && selection.ids.includes(ticket.id))) && "bg-accent/50 hover:bg-accent/60",
                )}
                key={ticket.id}
              >
                {canSelect ? <TableCell className="relative"><ResponseEdge ticket={ticket} /><SelectionCheckbox label={`${formatTicketNumber(ticket.ticket_number)} 선택`} checked={selection.ids.includes(ticket.id)} disabled={selection.disabled} onChange={() => selection.onToggle(ticket.id)} /></TableCell> : null}
                <TableCell className={cn("relative min-w-0", isAgent && "py-5 pr-5")}>
                  {!canSelect && !isCustomer ? <ResponseEdge ticket={ticket} /> : null}
                  <Link
                    href={resolveTicketHref(ticket.id)}
                    className="flex min-w-0 items-center gap-2 font-medium text-foreground hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className={cn("min-w-0", isAgent ? "line-clamp-2 whitespace-normal break-words text-sm leading-6" : "truncate")}>
                      {ticket.title}
                    </span>
                    <UnreadIndicator count={unreadCounts?.get(ticket.id)} />
                  </Link>
                  {isCustomer ? null : (
                    <p className="mt-1 max-w-md truncate text-xs text-muted-foreground">
                      <span className="font-mono">{formatTicketNumber(ticket.ticket_number)}</span> ·{" "}
                      {ticket.customer?.name ?? "고객 정보 없음"}
                      {isAgent ? ` · ${getCategoryLabel(ticket.category)}` : null}
                    </p>
                  )}
                </TableCell>
                <TableCell>
                  {isCustomer ? (
                    <StatusBadge status={ticket.status} />
                  ) : (
                    <StatusBadge status={ticket.status} />
                  )}
                </TableCell>
                {isCustomer ? null : (
                  <TableCell>
                    <PriorityBadge priority={ticket.priority} />
                  </TableCell>
                )}
                {isCustomer ? null : (
                  <TableCell className="pr-5">
                    <ResponseClock ticket={ticket} />
                  </TableCell>
                )}
                {role !== "admin" ? null : (
                  <TableCell className="truncate">
                    {getAssigneeLabel(ticket)}
                  </TableCell>
                )}
                {role !== "admin" ? null : (
                  <TableCell>
                    <CategoryBadge category={ticket.category} className="max-w-[4.75rem]" />
                  </TableCell>
                )}
                {isCustomer ? null : (
                  <TableCell>
                    <AIStatusBadges ticket={ticket} />
                  </TableCell>
                )}
                {isCustomer ? (
                  <TableCell className="truncate">
                    {getCategoryLabel(ticket.category)}
                  </TableCell>
                ) : null}
                <TableCell className={cn(dateCellClassName, !isCustomer && "font-mono")}>
                  {isCustomer
                    ? formatDate(ticket.updated_at)
                    : formatShortDateTime(ticket.updated_at)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
