"use client";

import { Headphones, LockKeyhole, Sparkles, UserRound } from "lucide-react";
import { useMemo, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { AttachmentList } from "@/features/attachments/attachment-list";
import type { Attachment } from "@/features/attachments/validation";
import { roleLabels } from "@/lib/domain-labels";
import { cn } from "@/lib/utils";

import type { TicketDetail, TicketLogItem, TicketReplyItem } from "../types";
import {
  actionLabels,
  formatLogValue,
  formatTime,
  groupItemsByDate,
  messageEchoActions,
} from "../utils/ticket-detail-format";

type TimelineEntry =
  | { kind: "origin"; id: string; at: string }
  | { kind: "message"; id: string; at: string; reply: TicketReplyItem }
  | { kind: "note"; id: string; at: string; reply: TicketReplyItem }
  | { kind: "log"; id: string; at: string; log: TicketLogItem };

type TimelineFilter = "all" | "conversation" | "internal";

const filterLabels: Record<TimelineFilter, string> = {
  all: "전체",
  conversation: "고객 대화",
  internal: "내부 기록",
};

function buildEntries(ticket: TicketDetail, replies: TicketReplyItem[], notes: TicketReplyItem[], logs: TicketLogItem[]) {
  const entries: TimelineEntry[] = [
    { kind: "origin", id: `origin-${ticket.id}`, at: ticket.created_at },
    ...replies.map((reply) => ({ kind: "message" as const, id: reply.id, at: reply.created_at, reply })),
    ...notes.map((reply) => ({ kind: "note" as const, id: reply.id, at: reply.created_at, reply })),
    ...logs
      .filter((log) => !messageEchoActions.has(log.action))
      .map((log) => ({ kind: "log" as const, id: log.id, at: log.created_at, log })),
  ];
  // Stable sort keeps a reply ahead of the log written in the same transaction.
  return entries.sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
}

function Avatar({ role, name }: { role: "customer" | "staff"; name?: string | null }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ring-4 ring-background",
        role === "customer" ? "bg-muted text-foreground" : "bg-primary text-primary-foreground",
      )}
    >
      {name ? name.slice(0, 1) : role === "customer" ? <UserRound className="size-4" /> : <Headphones className="size-4" />}
    </span>
  );
}

function MessageMeta({ name, caption, at }: { name: string; caption?: string; at: string }) {
  return (
    <header className="mb-2 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <span className="text-sm font-semibold text-foreground">{name}</span>
      {caption ? <span className="text-xs text-muted-foreground">{caption}</span> : null}
      <time dateTime={at} className="ml-auto font-mono text-xs text-muted-foreground tabular-nums">
        {formatTime(at)}
      </time>
    </header>
  );
}

function MessageBody({ content }: { content: string }) {
  return <p className="max-w-[72ch] whitespace-pre-wrap break-words text-[15px] leading-7 text-foreground">{content}</p>;
}

function staffName(reply: TicketReplyItem) {
  return reply.author ? reply.author.name : "지원팀";
}

export function TicketTimeline({
  ticket,
  replies,
  internalNotes,
  logs,
  attachments,
  people,
}: {
  ticket: TicketDetail;
  replies: TicketReplyItem[];
  internalNotes: TicketReplyItem[];
  logs: TicketLogItem[];
  attachments: Attachment[];
  people: ReadonlyMap<string, string>;
}) {
  const [filter, setFilter] = useState<TimelineFilter>("all");
  const entries = useMemo(() => buildEntries(ticket, replies, internalNotes, logs), [ticket, replies, internalNotes, logs]);
  const aiDraftReplyIds = useMemo(
    () => new Set(logs.filter((log) => log.action === "ai_draft_used_as_customer_reply" && log.after_value).map((log) => log.after_value as string)),
    [logs],
  );

  const counts: Record<TimelineFilter, number> = {
    all: entries.length,
    conversation: entries.filter((entry) => entry.kind === "origin" || entry.kind === "message").length,
    internal: entries.filter((entry) => entry.kind === "note" || entry.kind === "log").length,
  };
  const visible = entries.filter((entry) =>
    filter === "all" ? true : filter === "conversation" ? entry.kind === "origin" || entry.kind === "message" : entry.kind === "note" || entry.kind === "log",
  );
  const groups = groupItemsByDate(visible, (entry) => entry.at);
  const lastConversation = entries.findLast((entry) => entry.kind === "origin" || entry.kind === "message");
  const awaitingReply =
    (ticket.status === "open" || ticket.status === "in_progress") &&
    (lastConversation?.kind === "origin" || (lastConversation?.kind === "message" && lastConversation.reply.author_role === "customer"));
  const customerName = ticket.customer?.name ?? "고객";

  return (
    <section aria-labelledby="ticket-timeline-heading" className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="ticket-timeline-heading" className="text-base font-semibold">
          처리 기록
        </h2>
        <div role="group" aria-label="기록 보기" className="inline-flex rounded-lg border border-border bg-muted/50 p-0.5">
          {(Object.keys(filterLabels) as TimelineFilter[]).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
              className={cn(
                "rounded-md px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                filter === value ? "bg-card text-foreground shadow-xs" : "hover:text-foreground",
              )}
            >
              {filterLabels[value]} <span className="font-mono tabular-nums">{counts[value]}</span>
            </button>
          ))}
        </div>
      </div>

      {groups.length === 0 ? (
        <p className="rounded-lg border border-border bg-muted/30 p-6 text-center text-sm text-muted-foreground">
          {filter === "internal" ? "아직 내부 메모나 활동 기록이 없습니다." : "표시할 기록이 없습니다."}
        </p>
      ) : (
        <ol className="relative grid gap-5 before:absolute before:top-2 before:bottom-2 before:left-4 before:w-px before:bg-border">
          {groups.map((group) => (
            <li key={group.key} className="grid gap-4">
              <p className="relative z-10 ml-11 w-fit text-xs font-medium text-muted-foreground">{group.label}</p>
              <ol className="grid gap-4">
                {group.items.map((entry) => {
                  if (entry.kind === "log") {
                    const { log } = entry;
                    const actor = log.actor_id ? people.get(log.actor_id) : undefined;
                    const isAssignee = log.action === "assignee_changed";
                    const before = isAssignee ? (log.before_value ? (people.get(log.before_value) ?? "다른 상담원") : "담당자 없음") : formatLogValue(log.before_value, people);
                    const after = isAssignee ? (log.after_value ? (people.get(log.after_value) ?? "다른 상담원") : "담당자 없음") : formatLogValue(log.after_value, people);
                    const change = log.action.startsWith("ai_") ? null : before && after ? `${before} → ${after}` : after;
                    return (
                      <li key={entry.id} className="flex items-start gap-3 text-[13px] leading-5 text-muted-foreground">
                        <span aria-hidden="true" className="relative z-10 flex size-8 shrink-0 items-center justify-center">
                          <span className={cn("size-2 rounded-full ring-4 ring-background", log.action.startsWith("ai_") ? "border border-dashed border-ai-line bg-background" : "bg-muted-foreground/50")} />
                        </span>
                        <p className="min-w-0 flex-1 pt-1.5">
                          {actor ? <span className="font-medium text-foreground">{actor} </span> : null}
                          {actionLabels[log.action] ?? log.action}
                          {change ? <span className="text-foreground"> · {change}</span> : null}
                        </p>
                        <time dateTime={log.created_at} className="shrink-0 pt-1.5 font-mono text-xs tabular-nums">
                          {formatTime(log.created_at)}
                        </time>
                      </li>
                    );
                  }

                  if (entry.kind === "note") {
                    const { reply } = entry;
                    return (
                      <li key={entry.id} className="flex items-start gap-3">
                        <span aria-hidden="true" className="relative z-10 flex size-8 shrink-0 items-center justify-center rounded-full bg-note-soft text-note ring-4 ring-background">
                          <LockKeyhole className="size-3.5" />
                        </span>
                        <article aria-label="내부 메모" className="min-w-0 flex-1 rounded-lg border border-note-line/70 bg-note-soft px-4 py-3">
                          <MessageMeta name={staffName(reply)} caption="내부 메모 · 고객에게 보이지 않음" at={reply.created_at} />
                          <MessageBody content={reply.content} />
                          <AttachmentList attachments={attachments.filter((file) => file.reply_id === reply.id)} />
                        </article>
                      </li>
                    );
                  }

                  const isOrigin = entry.kind === "origin";
                  const reply = entry.kind === "message" ? entry.reply : null;
                  const fromCustomer = isOrigin || reply?.author_role === "customer";
                  const isLatestCustomer = awaitingReply && lastConversation?.id === entry.id;
                  return (
                    <li key={entry.id} id={reply ? `reply-${reply.id}` : undefined} className="flex scroll-mt-24 items-start gap-3">
                      <Avatar role={fromCustomer ? "customer" : "staff"} name={fromCustomer ? ticket.customer?.name : reply?.author?.name} />
                      <article
                        aria-label={isOrigin ? "최초 문의" : fromCustomer ? "고객 메시지" : "지원팀 답변"}
                        className={cn(
                          "min-w-0 flex-1 rounded-lg border bg-card px-4 py-3",
                          fromCustomer ? "border-border" : "border-border border-l-[3px] border-l-primary",
                          isLatestCustomer && "ring-2 ring-info-line/60",
                        )}
                      >
                        <MessageMeta
                          name={fromCustomer ? customerName : staffName(reply as TicketReplyItem)}
                          caption={isOrigin ? "최초 문의" : fromCustomer ? roleLabels.customer : `${roleLabels[(reply as TicketReplyItem).author_role]} · 고객에게 공개`}
                          at={entry.at}
                        />
                        <MessageBody content={isOrigin ? ticket.content : (reply as TicketReplyItem).content} />
                        <AttachmentList attachments={attachments.filter((file) => (isOrigin ? !file.reply_id : file.reply_id === reply?.id))} />
                        {(isLatestCustomer || (reply && aiDraftReplyIds.has(reply.id))) ? (
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {isLatestCustomer ? <Badge variant="info">답변이 필요한 메시지</Badge> : null}
                            {reply && aiDraftReplyIds.has(reply.id) ? (
                              <Badge variant="outline" className="text-muted-foreground" title="AI 초안을 상담원이 확인하고 보냈습니다">
                                <Sparkles aria-hidden="true" />AI 초안 · 상담원 확인 후 전송
                              </Badge>
                            ) : null}
                          </div>
                        ) : null}
                      </article>
                    </li>
                  );
                })}
              </ol>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
