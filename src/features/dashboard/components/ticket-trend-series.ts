import type { DailyTrendItem } from "../utils/daily-trend";

export type TrendPoint = DailyTrendItem & { tick: string; title: string };

export const trendSeries = [
  { key: "created", label: "접수", color: "var(--chart-1)" },
  { key: "answered", label: "답변", color: "var(--chart-2)" },
] as const;
