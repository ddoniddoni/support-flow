"use client";

import { BarChart3, Table2 } from "lucide-react";
import { useState } from "react";
import dynamic from "next/dynamic";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

import type { DailyTrendItem } from "../api/dashboard-api";
import { trendSeries as series, type TrendPoint } from "./ticket-trend-series";

// recharts is only needed once the chart is on screen; keep it out of the first bundle.
const TicketTrendPlot = dynamic(() => import("./ticket-trend-plot").then((module) => module.TicketTrendPlot), {
  ssr: false,
  loading: () => <Skeleton className="h-full w-full" />,
});

const weekdayFormatter = new Intl.DateTimeFormat("ko-KR", { weekday: "short" });

function toPoints(items: DailyTrendItem[]): TrendPoint[] {
  return items.map((item, index) => {
    const [year, month, day] = item.date.split("-").map(Number);
    const weekday = weekdayFormatter.format(new Date(year, month - 1, day));
    const isToday = index === items.length - 1;
    return {
      ...item,
      tick: isToday ? "오늘" : `${month}/${day}`,
      title: `${month}월 ${day}일 (${weekday})${isToday ? " · 오늘" : ""}`,
    };
  });
}

/**
 * Seven-day received vs. answered counts. Grouped bars keep each day comparable;
 * a table view carries the same numbers for screen readers and print.
 */
export function TicketTrendChart({ items, scopeLabel }: { items: DailyTrendItem[]; scopeLabel: string }) {
  const [view, setView] = useState<"chart" | "table">("chart");
  const points = toPoints(items);
  const totals = {
    created: items.reduce((sum, item) => sum + item.created, 0),
    answered: items.reduce((sum, item) => sum + item.answered, 0),
  };
  const isEmpty = totals.created === 0 && totals.answered === 0;

  return (
    <section id="ticket-trend" aria-labelledby="ticket-trend-title" className="flex min-w-0 scroll-mt-20 flex-col rounded-xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="ticket-trend-title" className="text-base font-semibold">최근 7일 접수 · 답변</h2>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">{scopeLabel}</p>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          aria-pressed={view === "table"}
          onClick={() => setView(view === "chart" ? "table" : "chart")}
        >
          {view === "chart" ? <Table2 aria-hidden="true" /> : <BarChart3 aria-hidden="true" />}
          {view === "chart" ? "표로 보기" : "차트로 보기"}
        </Button>
      </div>

      <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm" aria-label="범례">
        {series.map((item) => (
          <li key={item.key} className="flex items-center gap-2">
            <span aria-hidden="true" className="size-3 rounded-[3px]" style={{ background: item.color }} />
            <span className="text-muted-foreground">{item.label}</span>
            <span className="font-semibold tabular-nums text-foreground">{totals[item.key]}건</span>
          </li>
        ))}
      </ul>

      {view === "chart" ? (
        <div className="relative mt-3 min-h-56 flex-1" role="img" aria-label={`최근 7일 접수 ${totals.created}건, 답변 ${totals.answered}건. 날짜별 수치는 표로 보기에서 확인할 수 있습니다.`}>
          {/* Absolute so the plot fills whatever height the card is stretched to without feeding back into it. */}
          <div className="absolute inset-0">
            <TicketTrendPlot points={points} />
          </div>
          {isEmpty ? (
            <p className="absolute left-1/2 top-1/3 -translate-x-1/2 rounded-md bg-card px-3 py-1 text-center text-sm text-muted-foreground">최근 7일 동안 접수되거나 답변한 문의가 없습니다.</p>
          ) : null}
        </div>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <caption className="sr-only">최근 7일 날짜별 접수 및 답변 건수</caption>
            <thead>
              <tr className="border-b border-border text-left text-xs text-muted-foreground">
                <th scope="col" className="py-2 font-medium">날짜</th>
                <th scope="col" className="py-2 text-right font-medium">접수</th>
                <th scope="col" className="py-2 text-right font-medium">답변</th>
              </tr>
            </thead>
            <tbody>
              {points.map((point) => (
                <tr key={point.date} className="border-b border-border/60 last:border-0">
                  <th scope="row" className="py-2 text-left font-normal">{point.title}</th>
                  <td className="py-2 text-right tabular-nums">{point.created}건</td>
                  <td className="py-2 text-right tabular-nums">{point.answered}건</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
