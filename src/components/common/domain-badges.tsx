import { Badge } from "@/components/ui/badge";
import { AISuggestionChip } from "@/components/common/ai-suggestion";
import {
  getCategoryLabel,
  priorityLabels,
  sentimentLabels,
  statusLabels,
  urgencyLabels,
} from "@/lib/domain-labels";
import { priorityTones, statusTones } from "@/lib/domain-tones";
import { cn } from "@/lib/utils";
import type { AISentiment, AIUrgency, TicketPriority, TicketStatus } from "@/types/domain";

export function StatusBadge({ status, className }: { status: TicketStatus; className?: string }) {
  return (
    <Badge variant={statusTones[status]} className={className}>
      {statusLabels[status]}
    </Badge>
  );
}

export function PriorityBadge({ priority, className }: { priority: TicketPriority; className?: string }) {
  return (
    <Badge variant={priorityTones[priority]} className={className}>
      {priorityLabels[priority]}
    </Badge>
  );
}

export function CategoryBadge({ category, className }: { category: string; className?: string }) {
  return (
    <Badge variant="outline" className={cn("max-w-full truncate text-muted-foreground", className)}>
      {getCategoryLabel(category)}
    </Badge>
  );
}

/** AI signals are suggestions until reviewed, so they use the dashed chip. */
export function AISentimentChip({ sentiment }: { sentiment: AISentiment }) {
  return (
    <AISuggestionChip className={cn(sentiment === "negative" && "text-danger")}>
      감정 {sentimentLabels[sentiment]}
    </AISuggestionChip>
  );
}

export function AIUrgencyChip({ urgency }: { urgency: AIUrgency }) {
  return (
    <AISuggestionChip className={cn((urgency === "critical" || urgency === "high") && "text-danger")}>
      긴급도 {urgencyLabels[urgency]}
    </AISuggestionChip>
  );
}

export function AIConfidenceChip({ confidence }: { confidence: number }) {
  const percentage = Math.round(confidence * 100);
  return (
    <AISuggestionChip className={cn(confidence < 0.7 && "text-warning")}>
      신뢰도 <span className="font-mono tabular-nums">{percentage}%</span>
    </AISuggestionChip>
  );
}
