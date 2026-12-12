"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Check, X } from "lucide-react";

import { cn } from "@/lib/utils";
import type { Role } from "@/types/domain";
import {
  demoMissions,
  getDemoEvents,
  getServerDemoEvents,
  recordDemoEvent,
  subscribeDemoEvents,
} from "../demo-missions";

const dismissEvent = "supportflow:demo-guide-dismissed";
const ticketDetailPath = /^\/tickets\/[0-9a-f-]{36}$/;

function subscribeDismiss(callback: () => void) {
  window.addEventListener(dismissEvent, callback);
  return () => window.removeEventListener(dismissEvent, callback);
}

function isDismissed(key: string) {
  try {
    return sessionStorage.getItem(key) === "dismissed";
  } catch {
    return false;
  }
}

/** A three-step tour of the shared demo account. Progress follows real actions in this tab. */
export function DemoWelcome({ profileId, role }: { profileId: string; role: Role }) {
  const key = `supportflow:demo-guide:v2:${profileId}:${role}`;
  const pathname = usePathname();
  const storedDismissed = useSyncExternalStore(subscribeDismiss, () => isDismissed(key), () => true);
  const events = useSyncExternalStore(subscribeDemoEvents, getDemoEvents, getServerDemoEvents);
  const [closed, setClosed] = useState(false);

  useEffect(() => {
    if (ticketDetailPath.test(pathname)) recordDemoEvent("ticket-opened");
    if (pathname.startsWith("/tickets/ai-review")) recordDemoEvent("ai-review-opened");
  }, [pathname]);

  if (storedDismissed || closed) return null;

  const mission = demoMissions[role];
  const doneCount = mission.steps.filter((step) => events.includes(step.event)).length;
  const nextIndex = mission.steps.findIndex((step) => !events.includes(step.event));
  const finished = doneCount === mission.steps.length;

  function dismiss() {
    setClosed(true);
    try {
      sessionStorage.setItem(key, "dismissed");
      window.dispatchEvent(new Event(dismissEvent));
    } catch {
      /* Closing still works when browser storage is unavailable. */
    }
  }

  return (
    <aside
      aria-label="데모 체험 순서"
      className="mx-auto mt-4 w-[calc(100%-1.5rem)] max-w-[1600px] rounded-lg border border-border bg-card px-4 py-3 shadow-xs sm:w-[calc(100%-2rem)] lg:w-[calc(100%-3rem)]"
    >
      <div className="flex items-start gap-3">
        <div className="grid min-w-0 flex-1 gap-2.5 lg:flex lg:items-center lg:gap-5">
          <p className="flex shrink-0 items-baseline gap-2 text-sm font-semibold">
            {finished ? "체험을 모두 마쳤어요" : mission.title}
            <span className="font-mono text-xs font-medium text-muted-foreground tabular-nums" aria-label={`${mission.steps.length}단계 중 ${doneCount}단계 완료`}>
              {doneCount}/{mission.steps.length}
            </span>
          </p>
          <ol className="grid gap-0.5 text-sm sm:flex sm:flex-wrap sm:items-center sm:gap-x-1 sm:gap-y-1.5">
            {mission.steps.map((step, index) => {
              const done = events.includes(step.event);
              const current = index === nextIndex;
              return (
                <li key={step.event} className="flex items-center gap-1">
                  {index > 0 ? <span className="mx-1 hidden h-px w-4 bg-border sm:block" aria-hidden="true" /> : null}
                  <Link
                    href={step.href}
                    aria-current={current ? "step" : undefined}
                    className={cn(
                      "-ml-2 inline-flex h-8 items-center gap-1.5 rounded-md px-2 transition-colors sm:ml-0 sm:h-7 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      done && "text-muted-foreground hover:text-foreground",
                      current && "bg-accent font-medium text-accent-foreground",
                      !done && !current && "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <span
                      className={cn(
                        "grid size-4.5 shrink-0 place-items-center rounded-full border text-[10px] font-semibold",
                        done ? "border-success bg-success text-card" : current ? "border-primary text-primary" : "border-border",
                      )}
                      aria-hidden="true"
                    >
                      {done ? <Check className="size-3" strokeWidth={3} /> : index + 1}
                    </span>
                    {step.label}
                    {done ? <span className="sr-only">(완료)</span> : null}
                  </Link>
                </li>
              );
            })}
          </ol>
          {finished ? (
            <p className="text-xs text-muted-foreground lg:ml-auto">로그아웃한 뒤 다른 역할로 같은 문의를 살펴보세요.</p>
          ) : null}
        </div>
        <button
          type="button"
          aria-label="데모 체험 순서 닫기"
          className="-mr-1.5 grid size-8 shrink-0 cursor-pointer place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={dismiss}
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}
