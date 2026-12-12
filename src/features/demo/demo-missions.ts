import type { Role } from "@/types/domain";

/** Things a visitor can do in the demo. Mutation hooks report them with `recordDemoEvent`. */
export type DemoEvent =
  | "ticket-created"
  | "ticket-opened"
  | "feedback-sent"
  | "ai-draft-used"
  | "reply-sent"
  | "ai-review-opened"
  | "ai-reviewed"
  | "ticket-assigned";

export type DemoMission = {
  event: DemoEvent;
  label: string;
  href: string;
};

export const demoMissions: Record<Role, { title: string; steps: DemoMission[] }> = {
  customer: {
    title: "고객으로 문의하고 답변 받기",
    steps: [
      { event: "ticket-created", label: "문의 남기기", href: "/tickets/new#inquiry-heading" },
      { event: "ticket-opened", label: "지원팀 답변 확인하기", href: "/tickets" },
      { event: "feedback-sent", label: "답변 평가하기", href: "/tickets" },
    ],
  },
  agent: {
    title: "상담원으로 AI 초안을 검토해 답변하기",
    steps: [
      { event: "ticket-opened", label: "배정된 문의 열기", href: "/tickets" },
      { event: "ai-draft-used", label: "AI 초안을 작성창에 넣기", href: "/tickets" },
      { event: "reply-sent", label: "고객에게 답변 보내기", href: "/tickets" },
    ],
  },
  admin: {
    title: "관리자로 AI 판단을 검토하고 업무 배정하기",
    steps: [
      { event: "ai-review-opened", label: "AI 검토 대상 보기", href: "/tickets/ai-review" },
      { event: "ai-reviewed", label: "AI 분석 확인 또는 수정하기", href: "/tickets/ai-review" },
      { event: "ticket-assigned", label: "상담원에게 문의 배정하기", href: "/tickets" },
    ],
  },
};

const storageKey = "supportflow:demo-missions:v1";
const changeEvent = "supportflow:demo-missions-changed";
let memoryFallback: DemoEvent[] = [];
let cachedRaw: string | null = null;
let cachedEvents: DemoEvent[] = [];

function readRaw() {
  try {
    return sessionStorage.getItem(storageKey) ?? "[]";
  } catch {
    return JSON.stringify(memoryFallback);
  }
}

export function getDemoEvents(): DemoEvent[] {
  const raw = readRaw();
  // Return a stable array while storage is unchanged (useSyncExternalStore requirement).
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try {
      const parsed: unknown = JSON.parse(raw);
      cachedEvents = Array.isArray(parsed) ? (parsed.filter((value) => typeof value === "string") as DemoEvent[]) : [];
    } catch {
      cachedEvents = [];
    }
  }
  return cachedEvents;
}

const emptyEvents: DemoEvent[] = [];
export function getServerDemoEvents(): DemoEvent[] {
  return emptyEvents;
}

/** Records a completed demo action for this browser tab. Safe to call for any user. */
export function recordDemoEvent(event: DemoEvent) {
  if (typeof window === "undefined") return;
  const events = getDemoEvents();
  if (events.includes(event)) return;
  const next = [...events, event];
  memoryFallback = next;
  try {
    sessionStorage.setItem(storageKey, JSON.stringify(next));
  } catch {
    /* Storage can be blocked; the in-memory copy keeps this tab's progress. */
  }
  window.dispatchEvent(new Event(changeEvent));
}

export function subscribeDemoEvents(callback: () => void) {
  window.addEventListener(changeEvent, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(changeEvent, callback);
    window.removeEventListener("storage", callback);
  };
}
