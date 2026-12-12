import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type SignalTone = "neutral" | "info" | "warning" | "danger" | "success";
const tones: Record<SignalTone, { card: string; accent: string }> = {
  neutral: { card: "border-border bg-card", accent: "text-foreground" },
  info: { card: "border-info-line bg-info-soft", accent: "text-info" },
  warning: { card: "border-warning-line bg-warning-soft", accent: "text-warning" },
  danger: { card: "border-danger-line bg-danger-soft", accent: "text-danger" },
  success: { card: "border-success-line bg-success-soft", accent: "text-success" },
};

export function SignalCard({ label, value, description, tone = "neutral", icon: Icon, size = "default" }: {
  label: string;
  value: string;
  description: string;
  tone?: SignalTone;
  icon: LucideIcon;
  size?: "default" | "lg";
}) {
  return (
    <div className={cn("h-full min-w-0 rounded-xl border p-4", tones[tone].card)}>
      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground"><Icon className={cn("size-4 shrink-0", tones[tone].accent)} aria-hidden="true" />{label}</div>
      <p className={cn("mt-2 break-words font-semibold tabular-nums", tones[tone].accent, size === "lg" ? "text-3xl leading-10" : "text-lg leading-7")}>{value}</p>
      <p className="mt-1 text-xs leading-5 text-muted-foreground">{description}</p>
    </div>
  );
}
