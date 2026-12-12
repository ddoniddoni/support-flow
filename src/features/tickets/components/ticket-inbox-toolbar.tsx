"use client";

import { ListFilter, Search, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { AppSelect } from "@/components/ui/app-select";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { categoryLabels, priorityLabels, sentimentLabels, urgencyLabels } from "@/lib/domain-labels";
import { cn } from "@/lib/utils";
import { aiSentiments, aiUrgencies, ticketPriorities, type Role } from "@/types/domain";

import type { TicketViewCountKey } from "../api/tickets-api";
import { ticketCategories } from "../schemas/ticket-schema";
import type { TicketSortOption } from "../types";
import { getActiveView, getInboxViews, readViewParams, sortLabels, sortOptions, viewParamKeys } from "../utils/inbox-views";

export type ParamUpdates = Record<string, string | null>;

type FilterOption = { value: string; label: string };
type FilterDimension = { param: string; label: string; options: FilterOption[] };

const statusOptions: FilterOption[] = [
  { value: "answer_pending", label: "답변 대기" },
  { value: "resolved", label: "답변 완료" },
  { value: "closed", label: "종료" },
];
const aiReviewOptions: FilterOption[] = [
  { value: "yes", label: "검토 필요" },
  { value: "no", label: "검토 불필요" },
];

function getDimensions(role: Role, agents: { id: string; name: string }[]): FilterDimension[] {
  const category: FilterDimension = { param: "category", label: "분류", options: ticketCategories.map((value) => ({ value, label: categoryLabels[value] })) };
  if (role === "customer") return [category];
  return [
    { param: "status", label: "답변 상태", options: statusOptions },
    { param: "priority", label: "우선순위", options: ticketPriorities.map((value) => ({ value, label: priorityLabels[value] })) },
    category,
    ...(role === "admin"
      ? [{ param: "assignee", label: "담당자", options: [{ value: "unassigned", label: "미배정" }, ...agents.map((agent) => ({ value: agent.id, label: agent.name }))] }]
      : []),
    { param: "ai_review", label: "AI 검토", options: aiReviewOptions },
    { param: "ai_sentiment", label: "AI 감정", options: aiSentiments.map((value) => ({ value, label: sentimentLabels[value] })) },
    { param: "ai_urgency", label: "AI 긴급도", options: aiUrgencies.map((value) => ({ value, label: urgencyLabels[value] })) },
  ];
}

function readParam(searchParams: URLSearchParams, param: string) {
  if (param === "status" || param === "assignee" || param === "ai_review") return readViewParams(searchParams)[param];
  const value = searchParams.get(param);
  return value && value !== "all" ? value : undefined;
}

function SearchBox({ value, onSearch }: { value: string; onSearch: (value: string) => void }) {
  const [input, setInput] = useState(value);
  const [syncedValue, setSyncedValue] = useState(value);
  // Follow URL changes made elsewhere (back button, "모두 지우기") without remounting the field.
  if (value !== syncedValue) {
    setSyncedValue(value);
    if (value !== input.trim()) setInput(value);
  }

  useEffect(() => {
    const trimmed = input.trim();
    if (trimmed === value) return;
    const timer = window.setTimeout(() => onSearch(trimmed), 300);
    return () => window.clearTimeout(timer);
  }, [input, value, onSearch]);

  return (
    <div className="relative w-full sm:w-72">
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
      <Input
        type="search"
        aria-label="문의 제목 검색"
        className="h-9 pr-8 pl-9"
        value={input}
        placeholder="제목으로 검색"
        onChange={(event) => setInput(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") onSearch(input.trim());
        }}
      />
      {input ? (
        <button
          type="button"
          aria-label="검색어 지우기"
          className="absolute top-1/2 right-2 flex size-6 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
          onClick={() => {
            setInput("");
            onSearch("");
          }}
        >
          <X className="size-3.5" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

export function TicketInboxToolbar({
  role,
  searchParams,
  counts,
  agents,
  sort,
  getHref,
  onUpdate,
}: {
  role: Role;
  searchParams: URLSearchParams;
  counts?: Partial<Record<TicketViewCountKey, number>>;
  agents: { id: string; name: string }[];
  sort: TicketSortOption;
  getHref: (updates: ParamUpdates) => string;
  onUpdate: (updates: ParamUpdates, options?: { replace?: boolean }) => void;
}) {
  const views = getInboxViews(role);
  const activeView = getActiveView(views, readViewParams(searchParams));
  const dimensions = getDimensions(role, agents);
  const query = searchParams.get("q") ?? "";

  // View parameters already expressed by the selected tab are not repeated as chips.
  const chips = dimensions.flatMap((dimension) => {
    const value = readParam(searchParams, dimension.param);
    if (!value || (activeView && (viewParamKeys as readonly string[]).includes(dimension.param))) return [];
    const label = dimension.options.find((option) => option.value === value)?.label ?? (dimension.param === "assignee" ? "선택한 상담원" : value);
    return [{ param: dimension.param, text: `${dimension.label}: ${label}` }];
  });
  if (!activeView && searchParams.get("due") === "soon") chips.unshift({ param: "due", text: "기한 임박" });
  const resetUpdates = Object.fromEntries([...dimensions.map((dimension) => dimension.param), "due", "q"].map((param) => [param, null]));

  return (
    <div className="grid gap-3">
      <nav aria-label="문의 보기" className="-mx-1 flex gap-1 overflow-x-auto border-b border-border px-1">
        {views.map((view) => {
          const active = activeView?.key === view.key;
          const count = counts?.[view.key];
          return (
            <Link
              key={view.key}
              href={getHref({ ...Object.fromEntries(viewParamKeys.map((key) => [key, view.params[key] ?? null])), page: null })}
              aria-current={active ? "page" : undefined}
              className={cn(
                "-mb-px inline-flex h-10 shrink-0 items-center gap-2 border-b-2 border-transparent px-2.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:rounded-t-md focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                active && "border-foreground text-foreground",
              )}
            >
              {view.label}
              {count !== undefined ? (
                <span
                  className={cn(
                    "min-w-6 rounded-full px-1.5 py-0.5 text-center font-mono text-xs tabular-nums",
                    active ? "bg-foreground text-background" : view.key === "due" && count > 0 ? "bg-danger-soft text-danger" : "bg-muted text-muted-foreground",
                  )}
                >
                  {count}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      <div className="flex flex-wrap items-center gap-2">
        <SearchBox value={query} onSearch={(value) => onUpdate({ q: value || null, page: null }, { replace: true })} />

        <Popover>
          <PopoverTrigger render={<Button type="button" variant="outline" size="sm" className="h-9" />}>
            <ListFilter aria-hidden="true" />
            필터
          </PopoverTrigger>
          <PopoverContent className="grid w-[min(22rem,calc(100vw-2rem))] gap-4">
            <PopoverTitle>필터 추가</PopoverTitle>
            {dimensions.map((dimension) => {
              const current = readParam(searchParams, dimension.param);
              return (
                <fieldset key={dimension.param} className="grid gap-1.5">
                  <legend className="mb-1.5 text-xs font-medium text-muted-foreground">{dimension.label}</legend>
                  <div className="flex flex-wrap gap-1.5">
                    {dimension.options.map((option) => {
                      const pressed = current === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          aria-pressed={pressed}
                          onClick={() => onUpdate({ [dimension.param]: pressed ? null : option.value, page: null })}
                          className={cn(
                            "h-7 rounded-md border px-2.5 text-[13px] transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                            pressed ? "border-foreground bg-foreground text-background" : "border-border bg-card text-foreground hover:bg-muted",
                          )}
                        >
                          {option.label}
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              );
            })}
          </PopoverContent>
        </Popover>

        {chips.map((chip) => (
          <span key={chip.param} className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-muted/60 pr-1 pl-2.5 text-[13px]">
            {chip.text}
            <button
              type="button"
              aria-label={`${chip.text} 필터 제거`}
              onClick={() => onUpdate({ [chip.param]: null, page: null })}
              className="flex size-5 items-center justify-center rounded text-muted-foreground hover:bg-background hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              <X className="size-3.5" aria-hidden="true" />
            </button>
          </span>
        ))}
        {chips.length > 0 || query ? (
          <Link href={getHref({ ...resetUpdates, page: null })} className={buttonVariants({ variant: "ghost", size: "sm", className: "h-7 text-muted-foreground" })}>
            모두 지우기
          </Link>
        ) : null}

        <div className="ml-auto w-36">
          <AppSelect
            aria-label="정렬 기준"
            value={sort}
            onValueChange={(value) => onUpdate({ sort: value, page: null })}
            options={sortOptions.map((value) => ({ value, label: sortLabels[value] }))}
          />
        </div>
      </div>
    </div>
  );
}
