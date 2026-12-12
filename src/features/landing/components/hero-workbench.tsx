"use client";

import { Check, RotateCcw, Send, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { AISuggestion, AISuggestionChip } from "@/components/common/ai-suggestion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * A working miniature of the ticket workspace. The AI suggestion is dashed until
 * the visitor confirms it, and only a confirmed draft can be sent — the same rule
 * the real product follows. Nothing here talks to the server.
 */
type Step = "analyzing" | "suggested" | "confirmed" | "sent";

const draft =
  "안녕하세요, 김지윤 님. 중복 결제로 불편을 드려 죄송합니다. 12월 구독료가 두 번 청구된 것을 확인했고, 한 건은 오늘 취소 요청했습니다. 카드사에 따라 3~5영업일 안에 취소 내역이 보입니다.";

const announcements: Record<Step, string> = {
  analyzing: "AI가 문의를 읽고 있습니다.",
  suggested: "AI 제안이 준비되었습니다. 아직 사람이 확인하지 않았습니다.",
  confirmed: "상담원이 AI 제안을 확인했습니다. 이제 고객에게 보낼 수 있습니다.",
  sent: "확인한 초안을 고객에게 보냈습니다.",
};

const hints: Record<Step, string> = {
  analyzing: "요약, 분류, 답변 초안을 만드는 중입니다.",
  suggested: "점선은 아직 아무도 확인하지 않은 AI 제안입니다.",
  confirmed: "확인한 초안만 고객에게 보낼 수 있습니다.",
  sent: "고객은 답장만 봅니다. AI 분석은 지원팀에게만 보입니다.",
};

function Signals({ confirmed }: { confirmed: boolean }) {
  const items = [
    { label: "결제 문의", tone: "" },
    { label: "감정 부정", tone: "text-danger" },
    { label: "긴급도 높음", tone: "text-danger" },
  ];
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((item) =>
        confirmed ? (
          <Badge key={item.label} variant="outline" className={cn("bg-card", item.tone)}>
            {item.label}
          </Badge>
        ) : (
          <AISuggestionChip key={item.label} className={item.tone}>
            {item.label}
          </AISuggestionChip>
        ),
      )}
      {confirmed ? (
        <Badge variant="outline" className="bg-card text-muted-foreground">
          신뢰도 <span className="font-mono tabular-nums">82%</span>
        </Badge>
      ) : (
        <AISuggestionChip>
          신뢰도 <span className="font-mono tabular-nums">82%</span>
        </AISuggestionChip>
      )}
    </div>
  );
}

export function HeroWorkbench() {
  const [step, setStep] = useState<Step>("suggested");
  const timer = useRef<number | undefined>(undefined);
  const actionRef = useRef<HTMLButtonElement>(null);
  const moved = useRef(false);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  // Keep focus on the one action button as it changes label, so keyboard users
  // can walk the whole flow with Enter.
  useEffect(() => {
    if (moved.current && step !== "analyzing") actionRef.current?.focus();
  }, [step]);

  function go(next: Step) {
    moved.current = true;
    setStep(next);
  }

  function replay() {
    moved.current = true;
    setStep("analyzing");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    timer.current = window.setTimeout(() => setStep("suggested"), reduce ? 0 : 1100);
  }

  const answered = step === "sent";
  const confirmed = step === "confirmed" || step === "sent";

  return (
    <figure aria-label="문의 작업대 미리 체험" className="relative w-full">
      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-[0_1px_2px_rgb(26_29_33/0.04),0_16px_40px_-24px_rgb(26_29_33/0.25)]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-border px-5 py-3.5">
          <span className="font-mono text-xs font-medium text-muted-foreground tabular-nums">SF-0027</span>
          <span className="min-w-40 flex-1 text-sm font-semibold">결제가 두 번 청구됐어요</span>
          <Badge variant={answered ? "success" : "info"}>{answered ? "답변 완료" : "답변 대기"}</Badge>
          <span className="grid w-28 gap-1">
            <span className={cn("text-xs font-medium", answered ? "text-muted-foreground" : "text-warning")}>
              {answered ? "응답 완료" : (<><span className="font-mono tabular-nums">1</span>시간 <span className="font-mono tabular-nums">12</span>분 남음</>)}
            </span>
            <span aria-hidden="true" className={cn("block h-1 overflow-hidden rounded-full bg-muted", answered && "invisible")}>
              <span className="block h-full w-[82%] rounded-full bg-warning" />
            </span>
          </span>
        </div>

        <div className="grid gap-3 px-5 py-4">
          <div className="max-w-[92%] rounded-lg bg-muted/60 px-3.5 py-3">
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className="font-medium text-foreground">김지윤</span>고객
              <span className="font-mono tabular-nums">09:12</span>
            </p>
            <p className="mt-1.5 text-sm leading-6">
              이번 달 구독료가 카드에서 두 번 빠져나갔습니다. 카드사 앱에 같은 금액이 2건 보입니다. 한 건은 환불해 주세요.
            </p>
          </div>

          {answered ? (
            <div className="ml-auto max-w-[92%] rounded-lg border border-border bg-card px-3.5 py-3 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1 motion-safe:duration-300">
              <p className="flex items-center gap-2 text-xs text-muted-foreground">
                <span className="font-medium text-foreground">김상담</span>상담원
                <span className="font-mono tabular-nums">09:31</span>
              </p>
              <p className="mt-1.5 text-sm leading-6">{draft}</p>
              <p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
                <Check className="size-3.5" aria-hidden="true" />
                AI 초안 · 상담원 확인 후 전송
              </p>
            </div>
          ) : null}
        </div>

        <div className="border-t border-border bg-background px-5 pb-5 pt-6 [--suggestion-surface:var(--background)] dark:[--suggestion-surface:var(--card)] dark:bg-card">
          {step === "analyzing" ? (
            <div className="grid gap-2.5 rounded-lg border border-dashed border-ai-line px-3.5 pb-4 pt-4" role="status" aria-label="AI 분석 중">
              <p className="flex items-center gap-1.5 text-xs font-medium text-ai">
                <Sparkles className="size-3.5 motion-safe:animate-pulse" aria-hidden="true" />
                AI가 문의를 읽는 중…
              </p>
              <span className="h-3 w-4/5 rounded bg-muted motion-safe:animate-pulse" />
              <span className="h-3 w-3/5 rounded bg-muted motion-safe:animate-pulse" />
              <span className="h-12 w-full rounded bg-muted motion-safe:animate-pulse" />
            </div>
          ) : (
            <AISuggestion
              state={confirmed ? "confirmed" : "suggested"}
              label={confirmed ? "확인됨 · 김상담" : undefined}
              className="grid gap-3 transition-colors duration-300 motion-safe:animate-in motion-safe:fade-in"
            >
              <p className="text-sm font-medium leading-6">같은 달 구독료가 두 번 결제되어 한 건의 환불을 요청한 문의</p>
              <Signals confirmed={confirmed} />
              {answered ? (
                <p className="text-xs text-muted-foreground">
                  답변 초안은 <span className="font-mono tabular-nums">09:31</span>에 고객에게 보냈습니다.
                </p>
              ) : (
                <div className="grid gap-1">
                  <p className="text-xs font-medium text-muted-foreground">답변 초안</p>
                  <p className="text-sm leading-6 text-foreground/90">{draft}</p>
                </div>
              )}
            </AISuggestion>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
            {step === "suggested" ? (
              <Button ref={actionRef} onClick={() => go("confirmed")}>
                <Check aria-hidden="true" />
                확인하기
              </Button>
            ) : step === "confirmed" ? (
              <Button ref={actionRef} onClick={() => go("sent")}>
                <Send aria-hidden="true" />
                고객에게 보내기
              </Button>
            ) : step === "sent" ? (
              <Button ref={actionRef} variant="outline" onClick={replay}>
                <RotateCcw aria-hidden="true" />
                처음부터 다시
              </Button>
            ) : (
              <Button disabled>확인하기</Button>
            )}
            <p className="min-w-0 flex-1 text-xs leading-5 text-muted-foreground">{hints[step]}</p>
          </div>
        </div>
      </div>
      <p className="sr-only" aria-live="polite">{announcements[step]}</p>
    </figure>
  );
}
