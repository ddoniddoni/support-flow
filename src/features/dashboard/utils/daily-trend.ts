export const TREND_DAYS = 7;

export type DailyTrendItem = {
  /** Local calendar date, YYYY-MM-DD. */
  date: string;
  created: number;
  answered: number;
};

export function toLocalDateKey(value: Date) {
  const month = String(value.getMonth() + 1).padStart(2, "0");
  const day = String(value.getDate()).padStart(2, "0");
  return `${value.getFullYear()}-${month}-${day}`;
}

/** Buckets ticket creation and public staff replies into the last N local days, oldest first. */
export function buildDailyTrend(
  createdAt: readonly string[],
  answeredAt: readonly string[],
  todayStart: Date,
  days = TREND_DAYS,
): DailyTrendItem[] {
  const buckets = new Map<string, DailyTrendItem>();
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const day = new Date(todayStart);
    day.setDate(day.getDate() - offset);
    const date = toLocalDateKey(day);
    buckets.set(date, { date, created: 0, answered: 0 });
  }
  createdAt.forEach((value) => {
    const bucket = buckets.get(toLocalDateKey(new Date(value)));
    if (bucket) bucket.created += 1;
  });
  answeredAt.forEach((value) => {
    const bucket = buckets.get(toLocalDateKey(new Date(value)));
    if (bucket) bucket.answered += 1;
  });
  return Array.from(buckets.values());
}

/** One plain-language line comparing today with yesterday. */
export function formatDayDelta(today: number, yesterday: number) {
  const diff = today - yesterday;
  if (diff === 0) return "어제와 같음";
  return `어제보다 ${Math.abs(diff)}건 ${diff > 0 ? "많음" : "적음"}`;
}
