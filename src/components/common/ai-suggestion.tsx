import { Sparkles } from "lucide-react";
import type { ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/**
 * Visual grammar used across SupportFlow:
 * an AI suggestion nobody has confirmed yet is drawn dashed (frames) or as a soft tinted
 * chip (small values); a value a person confirmed is drawn with a solid border.
 */
export type SuggestionState = "suggested" | "confirmed";

export function AISuggestion({
  state = "suggested",
  label,
  className,
  children,
}: {
  state?: SuggestionState;
  /** Small caption shown on the frame edge. Defaults to "AI 제안" / "확인됨". */
  label?: string;
  className?: string;
  children: ReactNode;
}) {
  const caption = label ?? (state === "suggested" ? "AI 제안" : "확인됨");

  return (
    <div
      data-suggestion={state}
      className={cn(
        "relative rounded-lg border px-3.5 pb-3 pt-4",
        state === "suggested"
          ? "border-dashed border-ai-line"
          : "border-solid border-border bg-card",
        className,
      )}
    >
      <span
        className={cn(
          "absolute -top-2.5 left-3 inline-flex items-center gap-1 px-1.5 text-[11px] font-medium leading-5",
          state === "suggested" ? "text-ai" : "text-muted-foreground",
        )}
        style={{ backgroundColor: "var(--suggestion-surface, var(--card))" }}
      >
        {state === "suggested" ? <Sparkles className="size-3" aria-hidden="true" /> : null}
        {caption}
      </span>
      {children}
    </div>
  );
}

/** Compact chip form of an AI suggestion, e.g. "감정 부정". */
export function AISuggestionChip({
  children,
  className,
  title,
}: {
  children: ReactNode;
  className?: string;
  title?: string;
}) {
  return (
    <Badge variant="ai" className={cn("whitespace-nowrap", className)} title={title ?? "AI 제안 · 사람이 확인하기 전입니다"}>
      {children}
    </Badge>
  );
}
