"use client";

import { ClipboardList, Sparkles, UserRound } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { StatusBadge } from "@/components/common/domain-badges";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsPanel, TabsTab } from "@/components/ui/tabs";
import { AIAssistantPanel } from "@/features/ai/components/ai-assistant-panel";
import { useAIAnalysis } from "@/features/ai/hooks/use-ai-analysis";
import { isAnalysisOutdated } from "@/features/ai/utils/conversation-context";
import { getCategoryLabel } from "@/lib/domain-labels";
import { cn } from "@/lib/utils";
import type { Tables } from "@/types/database";

import { useCustomerTickets } from "../hooks/use-customer-tickets";
import { useResponseTarget } from "../hooks/use-response-target";
import type { TicketDetail } from "../types";
import { formatDateTime, formatTicketNumber } from "../utils/ticket-detail-format";
import { TicketOperationsPanel } from "./ticket-operations-panel";

type PanelTab = "work" | "ai" | "customer";

const tagLabels: Record<string, string> = {
  "refund-request": "환불 요청",
  "bug-report": "오류 신고",
  "account-help": "계정 지원",
  "billing-issue": "결제 문제",
  "cancellation-request": "해지 요청",
  "feature-request": "기능 요청",
  "priority-review": "검토 필요",
  "repeat-contact": "반복 문의",
  "needs-human-review": "검토 필요",
  vip: "VIP",
};

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right font-medium text-foreground">{children}</dd>
    </div>
  );
}

function WorkTab({ ticket, profile, hasPublicReply, latestReplyOrder }: { ticket: TicketDetail; profile: Pick<Tables<"profiles">, "id" | "role">; hasPublicReply: boolean; latestReplyOrder: number }) {
  const target = useResponseTarget(ticket);
  return (
    <div className="grid gap-5">
      <TicketOperationsPanel ticket={ticket} profile={profile} hasPublicReply={hasPublicReply} latestReplyOrder={latestReplyOrder} />
      <dl className="grid gap-2.5 border-t border-border pt-4 text-[13px]">
        <DetailRow label="응답 기한">
          <span className={cn(target.tone === "breached" && "text-danger", target.tone === "risk" && "text-warning")}>{target.label}</span>
        </DetailRow>
        <DetailRow label="접수">
          <span className="font-mono tabular-nums">{formatDateTime(ticket.created_at)}</span>
        </DetailRow>
        <DetailRow label="최근 변경">
          <span className="font-mono tabular-nums">{formatDateTime(ticket.updated_at)}</span>
        </DetailRow>
      </dl>
    </div>
  );
}

function CustomerTab({ ticket }: { ticket: TicketDetail }) {
  const others = useCustomerTickets({ customerId: ticket.customer_id, excludeTicketId: ticket.id, enabled: true });
  const tags = Array.from(new Set([getCategoryLabel(ticket.category), ...(ticket.latest_ai_analysis?.tags.map((tag) => tagLabels[tag] ?? getCategoryLabel(tag)) ?? [])])).slice(0, 6);

  return (
    <div className="grid gap-5">
      <div className="flex min-w-0 items-center gap-3">
        <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted font-semibold">
          {ticket.customer?.name?.slice(0, 1) ?? <UserRound className="size-4" />}
        </span>
        <div className="min-w-0">
          <p className="font-semibold">{ticket.customer?.name ?? "고객 정보 없음"}</p>
          <p className="truncate text-xs text-muted-foreground">{ticket.customer?.email}</p>
        </div>
      </div>

      <div className="grid gap-2">
        <p className="text-xs font-medium text-muted-foreground">문의 태그</p>
        <div className="flex flex-wrap gap-1.5">
          {tags.map((tag) => (
            <Badge key={tag} variant="secondary">
              {tag}
            </Badge>
          ))}
        </div>
      </div>

      <div className="grid gap-2">
        <p className="text-xs font-medium text-muted-foreground">이 고객의 다른 문의</p>
        {others.isLoading ? (
          <div className="grid gap-2">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : others.isError ? (
          <p className="text-sm text-muted-foreground">다른 문의를 불러오지 못했습니다.</p>
        ) : others.data?.length ? (
          <ul className="grid gap-1.5">
            {others.data.map((item) => (
              <li key={item.id}>
                <Link href={`/tickets/${item.id}`} className="grid gap-1 rounded-lg border border-border px-3 py-2 transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-ring">
                  <span className="truncate text-sm font-medium">{item.title}</span>
                  <span className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span className="font-mono">{formatTicketNumber(item.ticket_number)}</span>
                    {item.status ? <StatusBadge status={item.status} className="h-5 px-1.5 text-[11px]" /> : null}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">볼 수 있는 다른 문의가 없습니다.</p>
        )}
      </div>
    </div>
  );
}

export function TicketSidePanel({
  ticket,
  profile,
  hasPublicReply,
  latestReplyOrder,
  onUseReplyDraft,
  className,
}: {
  ticket: TicketDetail;
  profile: Pick<Tables<"profiles">, "id" | "role">;
  hasPublicReply: boolean;
  latestReplyOrder: number;
  onUseReplyDraft: (draft: string) => void;
  className?: string;
}) {
  const analysisQuery = useAIAnalysis({ ticketId: ticket.id, profile });
  const outdated = !!analysisQuery.data && isAnalysisOutdated(analysisQuery.data.source_reply_order, latestReplyOrder);
  const needsAttention = Boolean(ticket.ai_needs_review) || outdated;
  const [tab, setTab] = useState<PanelTab>(ticket.ai_needs_review ? "ai" : "work");

  return (
    <Tabs value={tab} onValueChange={(value) => setTab(value as PanelTab)} className={cn("gap-4", className)}>
      <TabsList>
        <TabsTab value="work">
          <ClipboardList aria-hidden="true" />처리
        </TabsTab>
        <TabsTab value="ai">
          <Sparkles aria-hidden="true" />AI
          {needsAttention ? (
            <span className="size-1.5 rounded-full bg-warning" title={outdated ? "업데이트 필요" : "검토 필요"}>
              <span className="sr-only">{outdated ? "업데이트 필요" : "검토 필요"}</span>
            </span>
          ) : null}
        </TabsTab>
        <TabsTab value="customer">
          <UserRound aria-hidden="true" />고객
        </TabsTab>
      </TabsList>
      {/* AI stays mounted so an in-progress correction survives a tab switch. */}
      <TabsPanel value="work">
        <WorkTab ticket={ticket} profile={profile} hasPublicReply={hasPublicReply} latestReplyOrder={latestReplyOrder} />
      </TabsPanel>
      <TabsPanel value="ai" keepMounted>
        <AIAssistantPanel ticketId={ticket.id} profile={profile} latestReplyOrder={latestReplyOrder} onUseReplyDraft={onUseReplyDraft} />
      </TabsPanel>
      <TabsPanel value="customer">
        <CustomerTab ticket={ticket} />
      </TabsPanel>
    </Tabs>
  );
}
