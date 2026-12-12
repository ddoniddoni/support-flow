import assert from "node:assert/strict";
import test from "node:test";
import { formatDate, formatDateTime, formatShortDateTime, formatTime } from "../../src/lib/format-date";

test("shared date formats use 24-hour Seoul time without 오전/오후", () => {
  const afternoon = "2026-12-13T06:01:09Z";
  assert.equal(formatDateTime(afternoon), "2026. 12. 13. 15:01");
  assert.equal(formatShortDateTime(afternoon), "12. 13. 15:01");
  assert.equal(formatDate(afternoon), "2026. 12. 13.");
  assert.equal(formatTime(afternoon), "15:01");
  // Just after midnight in Seoul is still the previous day in UTC.
  assert.equal(formatDateTime("2026-12-12T15:05:00Z"), "2026. 12. 13. 00:05");
  for (const value of [afternoon, "2026-12-12T15:05:00Z"]) {
    assert.doesNotMatch(formatDateTime(value), /오전|오후/);
  }
});
