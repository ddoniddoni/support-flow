import assert from "node:assert/strict";
import { test } from "node:test";

import { buildDailyTrend, formatDayDelta, toLocalDateKey } from "@/features/dashboard/utils/daily-trend";

test("daily trend keeps seven local days, oldest first, and ignores events outside the window", () => {
  const todayStart = new Date(2026, 11, 13);
  const at = (day: number, hour: number) => new Date(2026, 11, day, hour, 30).toISOString();
  const trend = buildDailyTrend(
    [at(13, 9), at(13, 23), at(12, 0), at(6, 10), at(1, 12)],
    [at(13, 10), at(7, 8)],
    todayStart,
  );

  assert.equal(trend.length, 7);
  assert.equal(trend[0].date, "2026-12-07");
  assert.equal(trend[6].date, toLocalDateKey(todayStart));
  assert.deepEqual(trend[6], { date: "2026-12-13", created: 2, answered: 1 });
  assert.deepEqual(trend[5], { date: "2026-12-12", created: 1, answered: 0 });
  assert.equal(trend[0].answered, 1);
  assert.equal(trend.reduce((sum, item) => sum + item.created, 0), 3);
});

test("day delta reads as a plain sentence", () => {
  assert.equal(formatDayDelta(5, 3), "어제보다 2건 많음");
  assert.equal(formatDayDelta(1, 4), "어제보다 3건 적음");
  assert.equal(formatDayDelta(2, 2), "어제와 같음");
});
