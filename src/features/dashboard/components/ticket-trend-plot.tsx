"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { trendSeries as series, type TrendPoint } from "./ticket-trend-series";

function TrendTooltip({ active, payload }: { active?: boolean; payload?: ReadonlyArray<{ payload?: unknown }> }) {
  const point = payload?.[0]?.payload as TrendPoint | undefined;
  if (!active || !point) return null;
  return (
    <div className="min-w-36 rounded-lg border border-border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-md">
      <p className="font-medium">{point.title}</p>
      <dl className="mt-1.5 grid gap-1">
        {series.map((item) => (
          <div key={item.key} className="flex items-center justify-between gap-4">
            <dt className="flex items-center gap-1.5 text-muted-foreground">
              <span aria-hidden="true" className="size-2.5 rounded-[3px]" style={{ background: item.color }} />
              {item.label}
            </dt>
            <dd className="font-medium tabular-nums">{point[item.key]}건</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function TicketTrendPlot({ points }: { points: TrendPoint[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={points} barGap={2} barCategoryGap="24%" margin={{ top: 8, right: 4, bottom: 0, left: -12 }} accessibilityLayer={false}>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis dataKey="tick" axisLine={false} tickLine={false} tickMargin={8} tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} interval={0} />
        <YAxis allowDecimals={false} axisLine={false} tickLine={false} width={40} tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} />
        <Tooltip cursor={{ fill: "var(--muted)", opacity: 0.7 }} content={<TrendTooltip />} isAnimationActive={false} />
        {series.map((item) => (
          <Bar key={item.key} dataKey={item.key} name={item.label} fill={item.color} radius={[4, 4, 0, 0]} maxBarSize={20} isAnimationActive={false} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}
