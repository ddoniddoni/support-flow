"use client";

import { ExternalLink } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import type { AIReviewQueueItem } from "../api/get-ai-review-queue";
import { formatAIVisibleText } from "../utils/ai-display-text";
import { AIConfidenceBadge } from "./ai-confidence-badge";
import { AISentimentChip, AIUrgencyChip } from "@/components/common/domain-badges";

type AIReviewTableProps = {
  items: AIReviewQueueItem[];
};

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function formatReviewDate(value: string) {
  const date = new Date(value);

  return {
    date: new Intl.DateTimeFormat("ko-KR", {
      year: "2-digit",
      month: "2-digit",
      day: "2-digit",
    }).format(date),
    time: new Intl.DateTimeFormat("ko-KR", {
      hour: "2-digit",
      minute: "2-digit",
    }).format(date),
  };
}

function formatTicketNumber(ticketNumber: number | null | undefined) {
  if (!ticketNumber) {
    return "접수번호 없음";
  }

  return `SF-${String(ticketNumber).padStart(4, "0")}`;
}

function getAssigneeLabel(ticket: NonNullable<AIReviewQueueItem["ticket"]>) {
  if (ticket.assignee?.name) {
    return ticket.assignee.name;
  }

  return ticket.status === "resolved" || ticket.status === "closed"
    ? "담당자 없음"
    : "담당자 필요";
}

function TicketSummary({ item }: { item: AIReviewQueueItem }) {
  const ticket = item.ticket;

  if (!ticket) {
    return (
      <div>
        <p className="font-medium text-foreground">티켓 정보 없음</p>
        <p className="mt-1 text-xs text-muted-foreground">{item.ticket_id}</p>
      </div>
    );
  }

  return (
    <div className="min-w-0">
      <Link
        href={`/tickets/${ticket.id}`}
        className="block truncate font-medium text-foreground hover:underline"
      >
        {ticket.title}
      </Link>
      <p className="mt-1 truncate text-xs text-muted-foreground">
        {formatTicketNumber(ticket.ticket_number)} ·{" "}
        {ticket.customer?.name ?? "고객 정보 없음"} ·{" "}
        {getAssigneeLabel(ticket)}
      </p>
    </div>
  );
}

function ReviewActions({ item }: { item: AIReviewQueueItem }) {
  return (
    <div className="grid gap-2 sm:flex sm:justify-end">
      <Button
        nativeButton={false}
        className="h-8 px-2.5"
        size="sm"
        variant="outline"
        render={<Link href={`/tickets/${item.ticket_id}`} />}
      >
        <ExternalLink className="size-4" aria-hidden="true" />
        티켓 확인
      </Button>
    </div>
  );
}

function MobileReviewCard({ item }: { item: AIReviewQueueItem }) {
  return (
    <div className="grid gap-3 rounded-lg border border-border bg-card p-4 shadow-sm">
      <TicketSummary item={item} />
      <div className="flex flex-wrap gap-2">
        <AISentimentChip sentiment={item.sentiment} />
        <AIUrgencyChip urgency={item.urgency} />
        <AIConfidenceBadge confidence={item.confidence} />
      </div>
      <p className="line-clamp-3 text-sm leading-6 text-muted-foreground">
        {item.summary}
      </p>
      {item.escalation_reason ? (
        <p className="rounded-md border border-red-200 bg-red-50 p-2 text-xs leading-5 text-red-700">
          {formatAIVisibleText(item.escalation_reason)}
        </p>
      ) : null}
      <div className="text-xs text-muted-foreground">
        생성 {formatDateTime(item.created_at)}
      </div>
      <ReviewActions item={item} />
    </div>
  );
}

export function AIReviewTable({ items }: AIReviewTableProps) {
  return (
    <div className="grid gap-3">
      <div className="grid gap-3 md:hidden">
        {items.map((item) => (
          <MobileReviewCard key={item.id} item={item} />
        ))}
      </div>

      <div className="hidden rounded-lg border border-border bg-card shadow-sm md:block">
        <Table className="min-w-[1040px] table-fixed">
          <colgroup>
            <col className="w-[280px]" />
            <col className="w-[176px]" />
            <col className="w-auto" />
            <col className="w-[132px]" />
            <col className="w-[112px]" />
          </colgroup>
          <TableHeader>
            <TableRow>
              <TableHead>티켓</TableHead>
              <TableHead>AI 상태</TableHead>
              <TableHead>상세 요약</TableHead>
              <TableHead className="text-right">생성일</TableHead>
              <TableHead className="text-right">상세</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((item) => {
              const createdAt = formatReviewDate(item.created_at);

              return (
                <TableRow key={item.id}>
                  <TableCell className="min-w-0">
                    <TicketSummary item={item} />
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1.5">
                      <AISentimentChip sentiment={item.sentiment} />
                      <AIUrgencyChip urgency={item.urgency} />
                      <AIConfidenceBadge confidence={item.confidence} />
                    </div>
                  </TableCell>
                  <TableCell className="min-w-0 whitespace-normal">
                    <p className="truncate text-sm text-foreground">
                      {item.summary}
                    </p>
                    <p className="mt-1 truncate text-xs text-muted-foreground">
                      {formatAIVisibleText(
                        item.escalation_reason ?? item.reason,
                      )}
                    </p>
                  </TableCell>
                  <TableCell className="text-right text-xs tabular-nums text-muted-foreground">
                    <time dateTime={item.created_at} className="grid gap-0.5">
                      <span className="text-foreground">{createdAt.date}</span>
                      <span>{createdAt.time}</span>
                    </time>
                  </TableCell>
                  <TableCell className="text-right">
                    <ReviewActions item={item} />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
