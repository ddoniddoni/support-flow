/**
 * Shared date and time formats. Every time is 24-hour (h23), so it never carries
 * 오전/오후 and can be set in the mono face. The zone is fixed to Seoul so a server
 * render (UTC on Vercel) and the browser print the same text.
 */
const timeZone = "Asia/Seoul";

const dateTimeFormat = new Intl.DateTimeFormat("ko-KR", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone,
});
const shortDateTimeFormat = new Intl.DateTimeFormat("ko-KR", {
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone,
});
const dateFormat = new Intl.DateTimeFormat("ko-KR", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone,
});
const timeFormat = new Intl.DateTimeFormat("ko-KR", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone,
});

type DateInput = string | number | Date;

const toDate = (value: DateInput) => (value instanceof Date ? value : new Date(value));

/** 2026. 12. 13. 15:01 */
export function formatDateTime(value: DateInput) {
  return dateTimeFormat.format(toDate(value));
}

/** 12. 13. 15:01, for recent events where the year is obvious. */
export function formatShortDateTime(value: DateInput) {
  return shortDateTimeFormat.format(toDate(value));
}

/** 2026. 12. 13. */
export function formatDate(value: DateInput) {
  return dateFormat.format(toDate(value));
}

/** 15:01 */
export function formatTime(value: DateInput) {
  return timeFormat.format(toDate(value));
}
