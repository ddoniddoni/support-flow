"use client";

import { useResponseTarget } from "@/features/tickets/hooks/use-response-target";
import { cn } from "@/lib/utils";

type ResponseClockTicket = Parameters<typeof useResponseTarget>[0];

const toneText = {
  normal: "text-muted-foreground",
  risk: "text-warning",
  breached: "text-danger",
  done: "text-muted-foreground",
} as const;

const toneBar = {
  normal: "bg-primary/70",
  risk: "bg-warning",
  breached: "bg-danger",
  done: "bg-transparent",
} as const;

/**
 * Response deadline as a thin progress band: how much of the response window is used.
 * `inline` fits a table cell, `header` sits under a ticket title.
 */
export function ResponseClock({
  ticket,
  variant = "inline",
  className,
}: {
  ticket: ResponseClockTicket;
  variant?: "inline" | "header";
  className?: string;
}) {
  const state = useResponseTarget(ticket);
  const percent = state.progress === null ? 0 : Math.round(state.progress * 100);

  return (
    <div
      className={cn("grid gap-1", variant === "header" ? "w-full max-w-xs" : "w-full min-w-[5.5rem]", className)}
      title={state.description}
    >
      <span className={cn("text-xs font-medium tabular-nums", toneText[state.tone])}>
        {state.label}
      </span>
      <span
        className={cn("block h-1 overflow-hidden rounded-full bg-muted", state.tone === "done" && "invisible")}
        role="meter"
        aria-label="응답 기한 사용률"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-valuetext={state.label}
      >
        <span
          className={cn("block h-full rounded-full transition-[width,background-color] duration-500", toneBar[state.tone])}
          style={{ width: `${Math.max(percent, 4)}%` }}
        />
      </span>
    </div>
  );
}
