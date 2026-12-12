import { aiSentiments, aiUrgencies, ticketPriorities, type AISentiment, type AIUrgency } from "@/types/domain";
import type { Role } from "@/types/domain";

import type { TicketListFilters, TicketViewCountKey } from "../api/tickets-api";
import type { TicketSortOption } from "../types";

/**
 * Inbox views are named presets over the URL parameters the rest of the app already links
 * to (`status`, `assignee`, `ai_review`, `due`). Any other filter stays a removable chip.
 */
export type InboxViewParams = { status?: string; assignee?: string; ai_review?: string; due?: string };
export type InboxView = { key: TicketViewCountKey; label: string; params: InboxViewParams };

export const viewParamKeys = ["status", "assignee", "ai_review", "due"] as const;

export function getInboxViews(role: Role): InboxView[] {
  if (role === "customer") {
    return [
      { key: "all", label: "전체", params: {} },
      { key: "pending", label: "답변 대기", params: { status: "answer_pending" } },
      { key: "resolved", label: "답변 완료", params: { status: "resolved" } },
      { key: "closed", label: "종료", params: { status: "closed" } },
    ];
  }
  return [
    { key: "all", label: role === "agent" ? "내 담당 전체" : "전체", params: {} },
    { key: "pending", label: "답변 대기", params: { status: "answer_pending" } },
    { key: "due", label: "기한 임박", params: { due: "soon" } },
    { key: "ai", label: "AI 검토 필요", params: { ai_review: "yes" } },
    ...(role === "admin" ? [{ key: "unassigned" as const, label: "미배정", params: { status: "answer_pending", assignee: "unassigned" } }] : []),
  ];
}

export const sortLabels: Record<TicketSortOption, string> = {
  priority_first: "우선 확인순",
  created_desc: "최신순",
  created_asc: "오래된순",
  updated_desc: "최근 수정순",
  title_asc: "제목순",
};
export const sortOptions = Object.keys(sortLabels) as TicketSortOption[];

function normalizeStatus(value: string | null) {
  if (value === "answer_pending" || value === "open" || value === "in_progress") return "answer_pending";
  if (value === "resolved" || value === "closed") return value;
  return undefined;
}

/** Reads the inbox URL into the view parameters, normalised so equivalent URLs compare equal. */
export function readViewParams(searchParams: URLSearchParams): InboxViewParams {
  const assignee = searchParams.get("assignee")?.trim();
  const aiReview = searchParams.get("ai_review");
  return {
    status: normalizeStatus(searchParams.get("status")),
    assignee: assignee && assignee !== "all" ? assignee : undefined,
    ai_review: aiReview === "yes" || aiReview === "no" ? aiReview : undefined,
    due: searchParams.get("due") === "soon" ? "soon" : undefined,
  };
}

/** The view whose preset equals the current parameters exactly, or null for a custom mix. */
export function getActiveView(views: InboxView[], current: InboxViewParams) {
  return views.find((view) => viewParamKeys.every((key) => (view.params[key] ?? undefined) === current[key])) ?? null;
}

export function parseTicketFilters(searchParams: URLSearchParams, role: Role, pageSize: number): TicketListFilters {
  const view = readViewParams(searchParams);
  const defaultSort: TicketSortOption = role === "customer" ? "created_desc" : "priority_first";
  const sort = searchParams.get("sort") as TicketSortOption | null;
  const priority = searchParams.get("priority");
  const sentiment = searchParams.get("ai_sentiment");
  const urgency = searchParams.get("ai_urgency");
  const page = Number.parseInt(searchParams.get("page") ?? "1", 10);

  return {
    search: searchParams.get("q")?.trim() || undefined,
    status: (view.status as TicketListFilters["status"]) ?? "all",
    priority: priority && ticketPriorities.some((value) => value === priority) ? (priority as TicketListFilters["priority"]) : "all",
    assignee: view.assignee ?? "all",
    category: searchParams.get("category") ?? "all",
    aiNeedsReview: (view.ai_review as TicketListFilters["aiNeedsReview"]) ?? "all",
    aiSentiment: sentiment && aiSentiments.some((value) => value === sentiment) ? (sentiment as AISentiment) : "all",
    aiUrgency: urgency && aiUrgencies.some((value) => value === urgency) ? (urgency as AIUrgency) : "all",
    due: view.due === "soon" ? "soon" : undefined,
    sort: sort && sortOptions.includes(sort) ? sort : defaultSort,
    page: Number.isNaN(page) || page < 1 ? 1 : page,
    pageSize,
  };
}
