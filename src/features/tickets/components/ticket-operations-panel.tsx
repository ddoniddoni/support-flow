"use client";

import { useState } from "react";

import { AISuggestion } from "@/components/common/ai-suggestion";
import { Button } from "@/components/ui/button";
import { useAIAnalysis } from "@/features/ai/hooks/use-ai-analysis";
import { isAnalysisOutdated } from "@/features/ai/utils/conversation-context";
import { priorityLabels, statusLabels } from "@/lib/domain-labels";
import { priorityTones, statusTones, toneDotClasses } from "@/lib/domain-tones";
import type { Tables } from "@/types/database";
import { ticketPriorities, type TicketPriority, type TicketStatus } from "@/types/domain";

import { useAgents } from "../hooks/use-agents";
import { useUpdateTicketAction } from "../hooks/use-update-ticket-action";
import type { TicketDetail } from "../types";
import { TicketPropertySelect, type TicketPropertyOption } from "./ticket-property-select";

type OperationField = "status" | "priority" | "assignee";

const visibleStatusOptions = ["open", "resolved", "closed"] as const;

export function TicketOperationsPanel({
  ticket,
  profile,
  hasPublicReply,
  latestReplyOrder,
}: {
  ticket: TicketDetail;
  hasPublicReply: boolean;
  latestReplyOrder: number;
  profile: Pick<Tables<"profiles">, "id" | "role">;
}) {
  const [pendingField, setPendingField] = useState<OperationField | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isAdmin = profile.role === "admin";
  const agentsQuery = useAgents(isAdmin);
  const analysisQuery = useAIAnalysis({ ticketId: ticket.id, profile });
  const updateAction = useUpdateTicketAction();
  const isPending = updateAction.isPending;
  const visibleStatusValue = ticket.status === "in_progress" ? "open" : ticket.status;

  const analysis = analysisQuery.data;
  const suggestedPriority =
    isAdmin &&
    analysis?.suggested_priority &&
    analysis.review_decision !== "rejected" &&
    !isAnalysisOutdated(analysis.source_reply_order, latestReplyOrder) &&
    analysis.suggested_priority !== ticket.priority
      ? analysis.suggested_priority
      : null;

  function runAction(field: OperationField, input: { status?: TicketStatus; priority?: TicketPriority; assigneeId?: string | null }, success = "변경 사항을 저장했습니다.") {
    setPendingField(field);
    setMessage(null);
    setError(null);
    updateAction.mutate(
      { ticketId: ticket.id, profile, ...input },
      {
        onSuccess: () => setMessage(success),
        onError: (mutationError) => setError(mutationError instanceof Error ? mutationError.message : "변경 사항을 저장하지 못했습니다."),
        onSettled: () => setPendingField(null),
      },
    );
  }

  const agentOptions: TicketPropertyOption[] = [
    { value: "unassigned", label: "담당자 없음", description: "담당할 상담원을 선택해 주세요" },
    ...(agentsQuery.data ?? []).map((agent) => ({ value: agent.id, label: agent.name, description: agent.email, avatar: agent.name.slice(0, 1) })),
  ];
  // Keep the current assignment visible while the option list loads or fails.
  if (ticket.assignee_id && !agentOptions.some((option) => option.value === ticket.assignee_id)) {
    agentOptions.push({
      value: ticket.assignee_id,
      label: ticket.assignee?.name ?? "현재 담당자",
      description: ticket.assignee?.email,
      avatar: ticket.assignee?.name.slice(0, 1),
    });
  }

  return (
    <div className="grid gap-4">
      <TicketPropertySelect
        id="status"
        label="답변 상태"
        value={visibleStatusValue}
        options={visibleStatusOptions.map((status) => ({
          value: status,
          label: statusLabels[status],
          color: toneDotClasses[statusTones[status]],
          disabled: status === "resolved" && !hasPublicReply,
          description: status === "resolved" && !hasPublicReply ? "최신 고객 메시지에 답변 후 선택 가능" : undefined,
        }))}
        disabled={isPending}
        pending={pendingField === "status"}
        onValueChange={(status) => {
          if (status !== "resolved" || hasPublicReply) runAction("status", { status: status as TicketStatus });
        }}
      />
      {!hasPublicReply ? (
        <p className="text-[13px] leading-5 text-muted-foreground">고객 답변을 보내면 자동으로 답변 완료가 됩니다. 내부 메모와 AI 초안은 답변으로 치지 않습니다.</p>
      ) : null}

      {isAdmin ? (
        <>
          <TicketPropertySelect
            id="priority"
            label="우선순위"
            value={ticket.priority}
            options={ticketPriorities.map((priority) => ({ value: priority, label: priorityLabels[priority], color: toneDotClasses[priorityTones[priority]] }))}
            disabled={isPending}
            pending={pendingField === "priority"}
            onValueChange={(priority) => runAction("priority", { priority: priority as TicketPriority })}
          />
          {suggestedPriority ? (
            <AISuggestion className="flex items-center justify-between gap-3 [--suggestion-surface:var(--card)]">
              <p className="text-sm">
                우선순위 <span className="font-semibold">{priorityLabels[suggestedPriority]}</span>
              </p>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isPending}
                onClick={() => runAction("priority", { priority: suggestedPriority }, `AI 제안대로 우선순위를 ${priorityLabels[suggestedPriority]}(으)로 바꿨습니다.`)}
              >
                적용
              </Button>
            </AISuggestion>
          ) : null}
          <TicketPropertySelect
            id="assignee"
            label="담당자"
            value={ticket.assignee_id ?? "unassigned"}
            options={agentOptions}
            disabled={isPending || agentsQuery.isLoading || agentsQuery.isError}
            pending={pendingField === "assignee" || agentsQuery.isLoading}
            onValueChange={(assigneeId) => runAction("assignee", { assigneeId: assigneeId === "unassigned" ? null : assigneeId })}
          />
          {agentsQuery.isError ? (
            <div role="alert" className="text-xs text-danger">
              담당자 목록을 불러오지 못했습니다.
              <Button type="button" variant="link" size="sm" disabled={agentsQuery.isFetching} onClick={() => void agentsQuery.refetch()}>
                다시 시도
              </Button>
            </div>
          ) : null}
        </>
      ) : (
        <dl className="grid gap-3 text-sm">
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">우선순위</dt>
            <dd className="font-medium">{priorityLabels[ticket.priority]}</dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">담당자</dt>
            <dd className="font-medium">{ticket.assignee?.name ?? "담당자 없음"}</dd>
          </div>
        </dl>
      )}

      {message ? <p role="status" className="text-sm text-success">{message}</p> : null}
      {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
    </div>
  );
}
