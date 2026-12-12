import type { AISentiment, AIUrgency, TicketPriority, TicketStatus } from "@/types/domain";

/** Semantic tones defined in globals.css (`--tone-*`) and exposed as Badge variants. */
export type Tone = "info" | "success" | "warning" | "danger" | "neutral" | "note";

export const statusTones: Record<TicketStatus, Tone> = {
  open: "info",
  in_progress: "info",
  resolved: "success",
  closed: "neutral",
};

export const priorityTones: Record<TicketPriority, Tone> = {
  low: "neutral",
  medium: "neutral",
  high: "warning",
  urgent: "danger",
};

export const sentimentTones: Record<AISentiment, Tone> = {
  positive: "success",
  neutral: "neutral",
  negative: "danger",
};

export const urgencyTones: Record<AIUrgency, Tone> = {
  low: "neutral",
  medium: "neutral",
  high: "warning",
  critical: "danger",
};

/** Small dot colors for selects and legends, using the same tones. */
export const toneDotClasses: Record<Tone, string> = {
  info: "bg-info",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  neutral: "bg-neutral",
  note: "bg-note-line",
};
