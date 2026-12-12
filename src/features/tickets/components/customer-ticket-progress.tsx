"use client";

import { Check } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { useResponseTarget } from "../hooks/use-response-target";
import type { TicketDetail } from "../types";

const deadlineFormat = new Intl.DateTimeFormat("ko-KR", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Seoul" });

const steps = ["접수됨", "확인 중", "답변 완료"] as const;

/**
 * Where the customer's ticket stands, in the three steps a customer cares about,
 * plus what to expect next (target time, delay, or the latest answer).
 */
export function CustomerTicketProgress({
  ticket,
  hasStaffReply,
  latestStaffReplyId,
}: {
  ticket: TicketDetail;
  hasStaffReply: boolean;
  latestStaffReplyId?: string;
}) {
  const target = useResponseTarget(ticket);
  const answered = ticket.status === "resolved" || ticket.status === "closed";
  const reached = answered ? 2 : ticket.assignee_id || hasStaffReply ? 1 : 0;

  const message = answered
    ? ticket.status === "closed"
      ? "종료된 문의입니다. 더 궁금한 점이 있으면 아래에서 이어서 문의할 수 있어요."
      : "지원팀 답변이 등록되었습니다. 해결되지 않았다면 아래에서 이어서 문의해 주세요."
    : target.tone === "breached"
      ? "목표 시간 안에 답변을 드리지 못했습니다. 추가로 전할 내용이 있으면 아래에 남겨 주세요."
      : target.deadline
        ? `${deadlineFormat.format(new Date(target.deadline))}까지 답변하는 것을 목표로 합니다.`
        : "담당자가 확인하는 대로 답변을 드립니다.";

  return (
    <section aria-label="문의 진행 상황" className="grid gap-4 rounded-xl border border-border bg-card p-5">
      <ol className="grid grid-cols-3 gap-2">
        {steps.map((label, index) => {
          const done = index <= reached;
          const current = index === reached;
          return (
            <li key={label} aria-current={current ? "step" : undefined} className="grid gap-2">
              <span className={cn("h-1 rounded-full", done ? (answered ? "bg-success" : "bg-primary") : "bg-muted")} />
              <span className={cn("flex items-center gap-1.5 text-sm", current ? "font-semibold text-foreground" : done ? "text-foreground" : "text-muted-foreground")}>
                {done && !current ? <Check className="size-3.5 text-muted-foreground" aria-hidden="true" /> : null}
                {label}
              </span>
            </li>
          );
        })}
      </ol>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className={cn("text-sm leading-6", target.tone === "breached" && !answered ? "text-danger" : "text-muted-foreground")}>{message}</p>
        {answered && latestStaffReplyId ? (
          <a href={`#customer-reply-${latestStaffReplyId}`} className={buttonVariants({ variant: "outline", size: "sm", className: "shrink-0" })}>
            최신 답변 보기 ↓
          </a>
        ) : null}
      </div>
    </section>
  );
}
