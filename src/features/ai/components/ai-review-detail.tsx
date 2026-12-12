"use client";

import { Check, Edit3, ExternalLink, Loader2, ShieldAlert, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";

import { ActionDialog } from "@/components/common/action-dialog";
import { AISuggestion, AISuggestionChip } from "@/components/common/ai-suggestion";
import { AIConfidenceChip, AISentimentChip, AIUrgencyChip, CategoryBadge, PriorityBadge, StatusBadge } from "@/components/common/domain-badges";
import { Button, buttonVariants } from "@/components/ui/button";
import { getCategoryLabel, priorityLabels, statusLabels } from "@/lib/domain-labels";
import { cn } from "@/lib/utils";
import type { Tables } from "@/types/database";

import type { AIReviewQueueItem } from "../api/get-ai-review-queue";
import { useReviewAIAnalysis } from "../hooks/use-review-ai-analysis";
import { formatAIVisibleText } from "../utils/ai-display-text";
import { splitByRiskTerms } from "../utils/ai-review-rules";
import { CorrectAnalysisForm } from "./ai-assistant-panel";

export type ReviewDecision = "approved" | "corrected" | "rejected";

/** Single-key shortcuts must not fire while someone is typing or a dialog is open. */
export function isShortcutBlocked(event: KeyboardEvent) {
  const target = event.target as HTMLElement | null;
  if (event.metaKey || event.ctrlKey || event.altKey) return true;
  if (target?.closest("input, textarea, select, [contenteditable='true'], [role='dialog']")) return true;
  return Boolean(document.querySelector("[role='dialog'][data-open], [role='alertdialog']"));
}

function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="ml-1 hidden rounded border border-current/25 px-1 font-mono text-[11px] leading-4 opacity-70 sm:inline-block">
      {children}
    </kbd>
  );
}

function HighlightedText({ text }: { text: string }) {
  return (
    <p className="max-w-[72ch] whitespace-pre-wrap break-words text-[15px] leading-7 text-foreground">
      {splitByRiskTerms(text).map((part, index) =>
        part.risk ? (
          <mark key={index} className="rounded-sm bg-warning-soft px-0.5 text-warning underline decoration-warning-line decoration-2 underline-offset-4">
            {part.text}
          </mark>
        ) : (
          <span key={index}>{part.text}</span>
        ),
      )}
    </p>
  );
}

function CompareRow({ label, suggested, current, differs }: { label: string; suggested: ReactNode; current: ReactNode; differs: boolean }) {
  return (
    <tr className="border-t border-border">
      <th scope="row" className="py-2.5 pr-3 text-left text-[13px] font-medium text-muted-foreground">
        {label}
      </th>
      <td className="py-2.5 pr-3">{suggested}</td>
      <td className="py-2.5 pr-3">{current}</td>
      <td className="py-2.5 text-right text-xs text-muted-foreground">{differs ? "다름" : ""}</td>
    </tr>
  );
}

export function AIReviewDetail({
  item,
  profile,
  onReviewed,
}: {
  item: AIReviewQueueItem;
  profile: Pick<Tables<"profiles">, "id" | "role">;
  onReviewed: (decision: ReviewDecision) => void;
}) {
  const ticket = item.ticket;
  const review = useReviewAIAnalysis();
  const [editing, setEditing] = useState(false);
  const [confirmReject, setConfirmReject] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pending = review.isPending;

  async function decide(decision: "approved" | "rejected") {
    setError(null);
    try {
      await review.mutateAsync({
        analysisId: item.id,
        ticketId: item.ticket_id,
        profile,
        decision,
        note: decision === "approved" ? "AI 검토 화면에서 확인했습니다." : "AI 검토 화면에서 제외했습니다.",
      });
      onReviewed(decision);
    } catch (mutationError) {
      setError(mutationError instanceof Error ? mutationError.message : "검토 결과를 저장하지 못했습니다.");
    }
  }

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (editing || pending || isShortcutBlocked(event)) return;
      const key = event.key.toLowerCase();
      if (key === "a") {
        event.preventDefault();
        void decide("approved");
      } else if (key === "e") {
        event.preventDefault();
        setEditing(true);
      } else if (key === "x") {
        event.preventDefault();
        setConfirmReject(true);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const suggestedStatus = item.suggested_status === "in_progress" ? "open" : item.suggested_status;
  const currentStatus = ticket?.status === "in_progress" ? "open" : ticket?.status;

  return (
    <article aria-labelledby="review-detail-title" className="grid content-start gap-6">
      <header className="grid gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-muted-foreground">
          <span>
            <span className="font-mono font-medium text-foreground">{ticket ? `SF-${String(ticket.ticket_number).padStart(4, "0")}` : "문의"}</span>
            {ticket?.customer?.name ? ` · ${ticket.customer.name}` : null}
            {` · 담당 ${ticket?.assignee?.name ?? "미배정"}`}
          </span>
          <Link href={`/tickets/${item.ticket_id}`} className={buttonVariants({ variant: "ghost", size: "sm", className: "h-7 text-muted-foreground" })}>
            <ExternalLink aria-hidden="true" />
            문의 상세
          </Link>
        </div>
        <h2 id="review-detail-title" className="text-xl leading-snug font-semibold tracking-tight break-words">
          {ticket?.title ?? "문의 정보 없음"}
        </h2>
        <div className="flex flex-wrap gap-1.5">
          <AISentimentChip sentiment={item.sentiment} />
          <AIUrgencyChip urgency={item.urgency} />
          <AIConfidenceChip confidence={item.confidence} />
        </div>
      </header>

      {item.escalation_reason ? (
        <section aria-label="검토 사유" className="flex gap-2.5 rounded-lg border border-warning-line bg-warning-soft px-4 py-3 text-sm leading-6">
          <ShieldAlert className="mt-1 size-4 shrink-0 text-warning" aria-hidden="true" />
          <div>
            <p className="font-semibold text-warning">검토가 필요한 이유</p>
            <p className="mt-0.5 text-foreground/85">{formatAIVisibleText(item.escalation_reason)}</p>
          </div>
        </section>
      ) : null}

      {ticket ? (
        <section aria-labelledby="review-original-heading" className="grid gap-2">
          <h3 id="review-original-heading" className="text-sm font-semibold">
            고객 원문 <span className="ml-1 text-xs font-normal text-muted-foreground">위험 신호 단어를 표시했습니다</span>
          </h3>
          <div className="rounded-lg border border-border bg-card px-4 py-3">
            <HighlightedText text={`${ticket.title}\n\n${ticket.content}`} />
          </div>
        </section>
      ) : null}

      <section aria-labelledby="review-compare-heading" className="grid gap-2">
        <h3 id="review-compare-heading" className="text-sm font-semibold">
          AI 제안과 현재 값
        </h3>
        <div className="overflow-x-auto rounded-lg border border-border bg-card px-4">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted-foreground">
                <th scope="col" className="w-20 py-2 font-medium">
                  <span className="sr-only">항목</span>
                </th>
                <th scope="col" className="py-2 font-medium">AI 제안</th>
                <th scope="col" className="py-2 font-medium">현재</th>
                <th scope="col" className="w-10 py-2">
                  <span className="sr-only">차이</span>
                </th>
              </tr>
            </thead>
            <tbody>
              <CompareRow
                label="우선순위"
                suggested={item.suggested_priority ? <AISuggestionChip>{priorityLabels[item.suggested_priority]}</AISuggestionChip> : <span className="text-muted-foreground">제안 없음</span>}
                current={ticket ? <PriorityBadge priority={ticket.priority} /> : "—"}
                differs={!!item.suggested_priority && item.suggested_priority !== ticket?.priority}
              />
              <CompareRow
                label="답변 상태"
                suggested={suggestedStatus ? <AISuggestionChip>{statusLabels[suggestedStatus]}</AISuggestionChip> : <span className="text-muted-foreground">제안 없음</span>}
                current={ticket ? <StatusBadge status={ticket.status} /> : "—"}
                differs={!!suggestedStatus && suggestedStatus !== currentStatus}
              />
              <CompareRow
                label="분류"
                suggested={<AISuggestionChip>{getCategoryLabel(item.category)}</AISuggestionChip>}
                current={ticket ? <CategoryBadge category={ticket.category} /> : "—"}
                differs={!!ticket && item.category !== ticket.category}
              />
            </tbody>
          </table>
        </div>
      </section>

      <section aria-label="AI 요약과 답변 초안" className="grid gap-5 [--suggestion-surface:var(--background)]">
        <AISuggestion label="AI 요약">
          <p className="text-[15px] leading-7">{item.summary}</p>
          {item.reason ? <p className="mt-2 text-[13px] leading-6 text-muted-foreground">{formatAIVisibleText(item.reason)}</p> : null}
        </AISuggestion>
        {item.reply_draft ? (
          <AISuggestion label="AI 답변 초안 · 문의 상세에서 검토 후 사용">
            <p className="whitespace-pre-wrap text-[15px] leading-7">{item.reply_draft}</p>
          </AISuggestion>
        ) : null}
      </section>

      {editing ? (
        <section aria-label="AI 분석 수정" className="grid gap-2">
          <h3 className="text-sm font-semibold">AI 분석 수정</h3>
          <CorrectAnalysisForm
            key={item.id}
            analysis={item}
            profile={profile}
            onCancel={() => setEditing(false)}
            onSaved={() => {
              setEditing(false);
              onReviewed("corrected");
            }}
          />
        </section>
      ) : (
        <div className="sticky bottom-0 -mx-1 grid gap-2 border-t border-border bg-background/95 px-1 pt-3 pb-1 backdrop-blur supports-backdrop-filter:bg-background/80">
          {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
          <div className="flex flex-wrap gap-2">
            <Button type="button" disabled={pending} onClick={() => void decide("approved")}>
              {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Check aria-hidden="true" />}
              AI 판단 확인
              <Kbd>A</Kbd>
            </Button>
            <Button type="button" variant="outline" disabled={pending} onClick={() => setEditing(true)}>
              <Edit3 aria-hidden="true" />
              수정 후 확인
              <Kbd>E</Kbd>
            </Button>
            <Button type="button" variant="ghost" className={cn("text-danger hover:bg-danger-soft hover:text-danger")} disabled={pending} onClick={() => setConfirmReject(true)}>
              <X aria-hidden="true" />
              분석 제외
              <Kbd>X</Kbd>
            </Button>
          </div>
        </div>
      )}

      <ActionDialog
        open={confirmReject}
        onClose={() => setConfirmReject(false)}
        title="이 AI 분석을 제외할까요?"
        description="답변 초안과 상태·우선순위 제안이 제거되고 운영 통계에서 빠집니다. 다시 쓰려면 문의 상세에서 재분석해 주세요."
      >
        <Button
          type="button"
          variant="destructive"
          disabled={pending}
          onClick={() => {
            setConfirmReject(false);
            void decide("rejected");
          }}
        >
          분석 제외하기
        </Button>
      </ActionDialog>
    </article>
  );
}
