import { priorityLabels, statusLabels } from "@/lib/domain-labels";
import type { TicketPriority, TicketStatus } from "@/types/domain";

const dateTimeFormat = new Intl.DateTimeFormat("ko-KR", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
// 24-hour times carry no Korean (오전/오후), so they can be set in the mono face.
const timeFormat = new Intl.DateTimeFormat("ko-KR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const dateGroupFormat = new Intl.DateTimeFormat("ko-KR", {
  year: "numeric",
  month: "long",
  day: "numeric",
  weekday: "short",
});

export function formatDateTime(value: string) {
  return dateTimeFormat.format(new Date(value));
}

export function formatTime(value: string) {
  return timeFormat.format(new Date(value));
}

function getDateGroupKey(value: string) {
  const date = new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/** Groups already-sorted items by calendar day, keeping their order. */
export function groupItemsByDate<T>(items: T[], getDate: (item: T) => string) {
  const groups = new Map<string, { key: string; label: string; items: T[] }>();

  items.forEach((item) => {
    const value = getDate(item);
    const key = getDateGroupKey(value);
    const group = groups.get(key) ?? { key, label: dateGroupFormat.format(new Date(value)), items: [] };
    group.items.push(item);
    groups.set(key, group);
  });

  return Array.from(groups.values());
}

export function formatTicketNumber(ticketNumber: number | null | undefined) {
  return ticketNumber ? `SF-${String(ticketNumber).padStart(4, "0")}` : "접수번호 없음";
}

export const actionLabels: Record<string, string> = {
  resolution_corrected_without_reply: "공개 답변 없는 완료 상태를 보정했습니다",
  status_changed: "상태를 변경했습니다",
  priority_changed: "우선순위를 변경했습니다",
  assignee_changed: "담당자를 변경했습니다",
  reply_added: "고객 답변을 등록했습니다",
  customer_feedback_submitted: "고객이 답변을 평가했습니다",
  customer_message_added: "고객이 메시지를 보냈습니다",
  internal_note_added: "내부 메모를 남겼습니다",
  ai_analysis_generated: "AI 분석을 생성했습니다",
  ai_analysis_regenerated: "AI 분석을 다시 생성했습니다",
  ai_analysis_approved: "AI 분석을 확인했습니다",
  ai_analysis_corrected: "AI 분석을 수정했습니다",
  ai_analysis_rejected: "AI 분석을 제외했습니다",
  ai_analysis_sent_to_review: "AI 검토를 요청했습니다",
  ai_draft_used_as_customer_reply: "AI 초안으로 답변을 보냈습니다",
};

/** Logs that only repeat a message already shown in the timeline. */
export const messageEchoActions = new Set(["reply_added", "customer_message_added", "internal_note_added"]);

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Turns a log value into readable Korean. Person ids are resolved through `people`;
 * other ids (analysis, reply) carry no meaning for the reader and are dropped.
 */
export function formatLogValue(value: string | null, people: ReadonlyMap<string, string>) {
  if (!value) return null;
  if (value === "helpful") return "도움이 됐어요";
  if (value === "unresolved") return "미해결 · 재상담 요청";
  if (value in statusLabels) return statusLabels[value as TicketStatus];
  if (value in priorityLabels) return priorityLabels[value as TicketPriority];
  if (uuidPattern.test(value)) return people.get(value) ?? null;
  return value;
}
