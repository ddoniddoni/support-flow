"use client";

import { ArrowLeft, PanelRightOpen } from "lucide-react";
import Link from "next/link";

import { CategoryBadge, PriorityBadge, StatusBadge } from "@/components/common/domain-badges";
import { ResponseClock } from "@/components/common/response-clock";
import { Button } from "@/components/ui/button";

import type { TicketDetail } from "../types";
import { formatDateTime, formatTicketNumber } from "../utils/ticket-detail-format";

export function TicketDetailHeader({
  ticket,
  isCustomer,
  onOpenPanel,
}: {
  ticket: TicketDetail;
  isCustomer: boolean;
  /** Shown below the desktop breakpoint, where the side panel lives in a sheet. */
  onOpenPanel?: () => void;
}) {
  return (
    <header className="grid gap-3">
      <div className="flex items-center justify-between gap-3">
        <Link className="inline-flex w-fit items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground" href="/tickets">
          <ArrowLeft className="size-4" aria-hidden="true" />
          {isCustomer ? "내 문의 목록" : "문의함"}
        </Link>
        {onOpenPanel ? (
          <Button type="button" variant="outline" size="sm" onClick={onOpenPanel}>
            <PanelRightOpen aria-hidden="true" />처리 · AI
          </Button>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted-foreground">
        <span className="font-mono font-medium text-foreground">{formatTicketNumber(ticket.ticket_number)}</span>
        <span>
          접수 <span className="font-mono tabular-nums">{formatDateTime(ticket.created_at)}</span>
        </span>
        {!isCustomer && ticket.customer?.name ? <span>고객 {ticket.customer.name}</span> : null}
        {!isCustomer ? <span>담당 {ticket.assignee?.name ?? "미배정"}</span> : null}
      </div>

      <h1 className="max-w-[48ch] text-2xl leading-snug font-semibold tracking-tight break-words text-foreground sm:text-[1.625rem]">{ticket.title}</h1>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge status={ticket.status} />
          {!isCustomer ? <PriorityBadge priority={ticket.priority} /> : null}
          <CategoryBadge category={ticket.category} />
        </div>
        {!isCustomer ? <ResponseClock ticket={ticket} variant="header" className="w-52" /> : null}
        {isCustomer ? (
          <a href="#customer-reply-composer" className="rounded-sm text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring">
            추가 문의 작성 ↓
          </a>
        ) : null}
      </div>
    </header>
  );
}
