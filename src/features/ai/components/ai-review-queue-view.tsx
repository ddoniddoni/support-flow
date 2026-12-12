"use client";

import { AlertCircle, ChevronLeft, ChevronRight, ShieldCheck } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { EmptyState, EmptyStateAction } from "@/components/common/empty-state";
import { AIConfidenceChip, AIUrgencyChip } from "@/components/common/domain-badges";
import { SearchBox } from "@/components/common/search-box";
import { AppSelect } from "@/components/ui/app-select";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useIsDesktop } from "@/hooks/use-is-desktop";
import { sentimentLabels, urgencyLabels } from "@/lib/domain-labels";
import { isShortcutBlocked } from "@/lib/keyboard";
import { cn } from "@/lib/utils";
import type { Tables } from "@/types/database";
import { aiSentiments, aiUrgencies, type AISentiment, type AIUrgency } from "@/types/domain";

import type { AIReviewQueueFilters, AIReviewQueueItem } from "../api/get-ai-review-queue";
import { useAIReviewQueue } from "../hooks/use-ai-review-queue";
import { formatAIVisibleText } from "../utils/ai-display-text";
import { AIReviewDetail, type ReviewDecision } from "./ai-review-detail";

type AIReviewQueueViewProps = {
  profile: Pick<Tables<"profiles">, "id" | "email" | "name" | "role">;
};

const decisionMessages: Record<ReviewDecision, string> = {
  approved: "AI 판단을 확인했습니다.",
  corrected: "AI 분석을 수정해 확인했습니다.",
  rejected: "AI 분석을 제외했습니다.",
};

function readFilters(searchParams: URLSearchParams): AIReviewQueueFilters {
  const sentiment = searchParams.get("sentiment");
  const urgency = searchParams.get("urgency");
  const page = Number.parseInt(searchParams.get("page") ?? "1", 10);
  return {
    search: searchParams.get("q")?.trim() || undefined,
    sentiment: sentiment && aiSentiments.some((value) => value === sentiment) ? (sentiment as AISentiment) : "all",
    urgency: urgency && aiUrgencies.some((value) => value === urgency) ? (urgency as AIUrgency) : "all",
    page: Number.isNaN(page) || page < 1 ? 1 : page,
    pageSize: 20,
  };
}

function UnauthorizedReviewState() {
  return (
    <div className="mx-auto grid max-w-3xl gap-5 px-5 py-7 sm:px-6 lg:px-8">
      <EmptyState
        title="AI 검토 화면에 접근할 수 없습니다"
        description="AI 자동 분류 결과와 운영자용 검토 항목은 상담원과 관리자만 확인할 수 있습니다."
        action={<EmptyStateAction href="/tickets">문의함으로 이동</EmptyStateAction>}
      />
    </div>
  );
}

function QueueItemButton({ item, selected, onSelect }: { item: AIReviewQueueItem; selected: boolean; onSelect: () => void }) {
  return (
    <button
      type="button"
      data-review-item={item.id}
      aria-current={selected ? "true" : undefined}
      onClick={onSelect}
      className={cn(
        "grid w-full min-w-0 gap-1.5 rounded-lg border px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-ring",
        selected ? "border-foreground/70 bg-card shadow-xs" : "border-transparent hover:bg-card/70",
      )}
    >
      <span className="flex min-w-0 items-baseline justify-between gap-2">
        <span className="min-w-0 truncate text-sm font-medium text-foreground">{item.ticket?.title ?? "문의 정보 없음"}</span>
        <span className="shrink-0 font-mono text-xs text-muted-foreground">
          {item.ticket ? `SF-${String(item.ticket.ticket_number).padStart(4, "0")}` : ""}
        </span>
      </span>
      {item.escalation_reason ? (
        <span className="line-clamp-2 text-xs leading-5 text-muted-foreground">{formatAIVisibleText(item.escalation_reason)}</span>
      ) : null}
      <span className="flex flex-wrap gap-1">
        <AIUrgencyChip urgency={item.urgency} />
        <AIConfidenceChip confidence={item.confidence} />
      </span>
    </button>
  );
}

function WorkbenchSkeleton() {
  return (
    <div className="grid gap-6 xl:grid-cols-[380px_minmax(0,1fr)]">
      <div className="grid content-start gap-2">
        {Array.from({ length: 6 }).map((_, index) => (
          <Skeleton key={index} className="h-20 w-full" />
        ))}
      </div>
      <div className="hidden content-start gap-4 xl:grid">
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    </div>
  );
}

export function AIReviewQueueView({ profile }: AIReviewQueueViewProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isDesktop = useIsDesktop();
  const filters = useMemo(() => readFilters(new URLSearchParams(searchParams.toString())), [searchParams]);
  const queueQuery = useAIReviewQueue({ profile, filters });

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  // Reviewed items leave the list right away instead of waiting for the refetch.
  const [reviewedIds, setReviewedIds] = useState<string[]>([]);
  const [lastMessage, setLastMessage] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const items = useMemo(() => (queueQuery.data?.items ?? []).filter((item) => !reviewedIds.includes(item.id)), [queueQuery.data, reviewedIds]);
  const selected = items.find((item) => item.id === selectedId) ?? (isDesktop ? items[0] : undefined) ?? null;
  const remaining = Math.max(0, (queueQuery.data?.total ?? 0) - (queueQuery.data?.items.filter((item) => reviewedIds.includes(item.id)).length ?? 0));
  const reviewedCount = reviewedIds.length;
  const page = filters.page ?? 1;

  function updateParams(updates: Record<string, string | null>, replace = false) {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(updates).forEach(([key, value]) => {
      if (!value || value === "all") params.delete(key);
      else params.set(key, value);
    });
    const queryString = params.toString();
    const href = queryString ? `${pathname}?${queryString}` : pathname;
    if (replace) router.replace(href, { scroll: false });
    else router.push(href, { scroll: false });
    setSelectedId(null);
  }

  function select(id: string) {
    setSelectedId(id);
    if (!isDesktop) setSheetOpen(true);
  }

  function handleReviewed(item: AIReviewQueueItem, decision: ReviewDecision) {
    const index = items.findIndex((candidate) => candidate.id === item.id);
    const next = items[index + 1] ?? items[index - 1] ?? null;
    setReviewedIds((current) => [...current, item.id]);
    setSelectedId(next?.id ?? null);
    setLastMessage(`${decisionMessages[decision]}${next ? " 다음 항목을 열었습니다." : ""}`);
    if (!next) setSheetOpen(false);
  }

  // j / k move through the queue on desktop.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!isDesktop || isShortcutBlocked(event)) return;
      const key = event.code;
      if (key !== "KeyJ" && key !== "KeyK") return;
      const index = items.findIndex((item) => item.id === selected?.id);
      const next = items[key === "KeyJ" ? index + 1 : index - 1];
      if (!next) return;
      event.preventDefault();
      setSelectedId(next.id);
      listRef.current?.querySelector(`[data-review-item="${next.id}"]`)?.scrollIntoView({ block: "nearest" });
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isDesktop, items, selected?.id]);

  if (profile.role === "customer") return <UnauthorizedReviewState />;

  const hasFilters = Boolean(filters.search || filters.sentiment !== "all" || filters.urgency !== "all");
  const progress = reviewedCount + remaining > 0 ? reviewedCount / (reviewedCount + remaining) : 0;
  const detail = selected ? (
    <AIReviewDetail key={selected.id} item={selected} profile={profile} onReviewed={(decision) => handleReviewed(selected, decision)} />
  ) : null;

  return (
    <div className="mx-auto grid max-w-[1600px] gap-5 px-4 py-6 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold text-foreground">AI 검토</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            신뢰도가 낮거나 위험 신호가 있는 AI 판단을 사람이 확인합니다. {profile.role === "agent" ? "내게 배정된 문의만 표시됩니다." : null}
          </p>
        </div>
        <div className="grid w-full gap-1.5 sm:w-64" aria-live="polite">
          <p className="flex items-baseline justify-between text-sm">
            <span>
              남은 검토 <span className="font-mono font-semibold tabular-nums">{remaining}</span>건
            </span>
            <span className="text-xs text-muted-foreground">
              이번에 <span className="font-mono tabular-nums">{reviewedCount}</span>건 처리
            </span>
          </p>
          <span className="block h-1 overflow-hidden rounded-full bg-muted" role="meter" aria-label="이번 검토 진행률" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
            <span className="block h-full rounded-full bg-success transition-[width] duration-500" style={{ width: `${Math.round(progress * 100)}%` }} />
          </span>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <SearchBox label="검토할 문의 제목 검색" value={filters.search ?? ""} onSearch={(value) => updateParams({ q: value || null, page: null }, true)} />
        <div className="w-36">
          <AppSelect
            aria-label="AI 감정 필터"
            value={filters.sentiment ?? "all"}
            onValueChange={(value) => updateParams({ sentiment: value, page: null })}
            options={[{ value: "all", label: "감정 전체" }, ...aiSentiments.map((value) => ({ value, label: `감정 ${sentimentLabels[value]}` }))]}
          />
        </div>
        <div className="w-40">
          <AppSelect
            aria-label="AI 긴급도 필터"
            value={filters.urgency ?? "all"}
            onValueChange={(value) => updateParams({ urgency: value, page: null })}
            options={[{ value: "all", label: "긴급도 전체" }, ...aiUrgencies.map((value) => ({ value, label: `긴급도 ${urgencyLabels[value]}` }))]}
          />
        </div>
        {isDesktop ? (
          <p className="ml-auto text-xs text-muted-foreground">
            <kbd className="font-mono">J</kbd>/<kbd className="font-mono">K</kbd> 이동 · <kbd className="font-mono">A</kbd> 확인 · <kbd className="font-mono">E</kbd> 수정 · <kbd className="font-mono">X</kbd> 제외
          </p>
        ) : null}
      </div>

      {lastMessage ? (
        <p role="status" className="text-sm text-success">
          {lastMessage}
        </p>
      ) : null}

      {queueQuery.isLoading ? <WorkbenchSkeleton /> : null}

      {queueQuery.isError ? (
        <div className="flex items-start gap-3 rounded-lg border border-danger-line bg-danger-soft p-4 text-sm text-danger">
          <AlertCircle className="mt-0.5 size-4" aria-hidden="true" />
          <div>
            <p className="font-medium">AI 검토 항목을 불러오지 못했습니다.</p>
            <Button type="button" variant="outline" size="sm" className="mt-3" disabled={queueQuery.isFetching} onClick={() => void queueQuery.refetch()}>
              다시 시도
            </Button>
          </div>
        </div>
      ) : null}

      {!queueQuery.isLoading && !queueQuery.isError && items.length === 0 ? (
        page > 1 && (queueQuery.data?.total ?? 0) > 0 ? (
          <EmptyState title="이 페이지의 검토를 마쳤습니다" description="이전 페이지에 남은 항목이 있습니다." action={<Button onClick={() => updateParams({ page: page - 1 > 1 ? String(page - 1) : null })}>이전 페이지로</Button>} />
        ) : (
          <div className="grid justify-items-center gap-2 rounded-xl border border-border bg-card px-6 py-12 text-center">
            <ShieldCheck className="size-8 text-success" aria-hidden="true" />
            <p className="font-semibold">{hasFilters ? "조건에 맞는 검토 항목이 없습니다" : reviewedCount ? "검토할 AI 판단을 모두 확인했습니다" : "검토할 AI 판단이 없습니다"}</p>
            <p className="max-w-md text-sm leading-6 text-muted-foreground">
              {hasFilters ? "검색어나 필터를 바꿔 보세요." : "새 문의가 들어와 AI가 확인을 요청하면 여기에 표시됩니다."}
            </p>
            {hasFilters ? <EmptyStateAction href={pathname}>필터 지우기</EmptyStateAction> : null}
          </div>
        )
      ) : null}

      {!queueQuery.isLoading && !queueQuery.isError && items.length > 0 ? (
        <div className="grid gap-6 xl:grid-cols-[380px_minmax(0,1fr)]">
          <div className="grid min-w-0 content-start gap-3">
            <div ref={listRef} role="list" aria-label="검토 대기 목록" className="grid gap-1 xl:sticky xl:top-4 xl:max-h-[calc(100dvh-2rem)] xl:overflow-y-auto xl:pr-1">
              {items.map((item) => (
                <div role="listitem" key={item.id} className="min-w-0">
                  <QueueItemButton item={item} selected={isDesktop && selected?.id === item.id} onSelect={() => select(item.id)} />
                </div>
              ))}
            </div>
            {queueQuery.data && queueQuery.data.pageCount > 1 ? (
              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <Button type="button" variant="outline" size="icon-sm" aria-label="이전 페이지" disabled={page <= 1} onClick={() => updateParams({ page: page - 1 > 1 ? String(page - 1) : null })}>
                  <ChevronLeft aria-hidden="true" />
                </Button>
                <span className="font-mono tabular-nums">
                  {page} / {queueQuery.data.pageCount}
                </span>
                <Button type="button" variant="outline" size="icon-sm" aria-label="다음 페이지" disabled={page >= queueQuery.data.pageCount} onClick={() => updateParams({ page: String(page + 1) })}>
                  <ChevronRight aria-hidden="true" />
                </Button>
              </div>
            ) : null}
          </div>

          {isDesktop ? (
            <div className="min-w-0">{detail}</div>
          ) : (
            <Sheet open={sheetOpen && !!selected} onOpenChange={setSheetOpen}>
              <SheetContent side="right" className="overflow-y-auto px-4 pt-10 pb-6 data-[side=right]:w-full data-[side=right]:sm:max-w-xl">
                <SheetTitle className="sr-only">AI 판단 검토</SheetTitle>
                {detail}
              </SheetContent>
            </Sheet>
          )}
        </div>
      ) : null}
    </div>
  );
}
