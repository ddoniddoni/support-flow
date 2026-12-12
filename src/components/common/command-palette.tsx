"use client";

import { Dialog } from "@base-ui/react/dialog";
import { useQuery } from "@tanstack/react-query";
import { CornerDownLeft, FileText, Keyboard, LockKeyhole, Loader2, MoonStar, Search, Send, SlidersHorizontal, Sparkles, type LucideIcon } from "lucide-react";
import { useTheme } from "next-themes";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";

import { StatusBadge } from "@/components/common/domain-badges";
import { getNavGroups } from "@/components/layout/workspace-nav";
import { searchTickets } from "@/features/tickets/api/tickets-api";
import { formatTicketNumber } from "@/features/tickets/utils/ticket-detail-format";
import { isShortcutBlocked } from "@/lib/keyboard";
import { cn } from "@/lib/utils";
import { dispatchWorkspaceCommand, useWorkspaceCommand, type WorkspaceCommand } from "@/lib/workspace-commands";
import type { Role, TicketStatus } from "@/types/domain";

type Profile = { id: string; role: Role };

type PaletteItem = {
  id: string;
  group: string;
  label: string;
  icon: LucideIcon;
  hint?: ReactNode;
  keywords?: string;
  /** Moves focus somewhere on the page, so the dialog must not restore focus on close. */
  movesFocus?: boolean;
  run: () => void;
};

const ticketPathPattern = /^\/tickets\/[0-9a-f-]{36}$/i;

function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded border border-border bg-muted px-1 font-mono text-[11px] text-muted-foreground">{children}</kbd>;
}

function useDebounced<T>(value: T, delay: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

function PaletteBody({ profile, onRun }: { profile: Profile; onRun: (item: PaletteItem) => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const { resolvedTheme, setTheme } = useTheme();
  const listId = useId();
  const [term, setTerm] = useState("");
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const searchTerm = useDebounced(term.trim(), 200);
  const isStaff = profile.role !== "customer";
  const onTicket = ticketPathPattern.test(pathname);

  const ticketQuery = useQuery({
    queryKey: ["ticket-search", profile.id, searchTerm],
    queryFn: () => searchTickets({ profile, term: searchTerm }),
    enabled: searchTerm.length > 0,
    staleTime: 30_000,
  });

  const items = useMemo(() => {
    const ticketActions: PaletteItem[] =
      isStaff && onTicket
        ? [
            { id: "compose-reply", group: "이 문의", label: "고객 답변 쓰기", icon: Send, hint: <Kbd>R</Kbd>, keywords: "reply 답장", movesFocus: true, run: () => dispatchWorkspaceCommand({ type: "compose", mode: "reply" }) },
            { id: "compose-note", group: "이 문의", label: "내부 메모 쓰기", icon: LockKeyhole, hint: <Kbd>N</Kbd>, keywords: "note 메모", movesFocus: true, run: () => dispatchWorkspaceCommand({ type: "compose", mode: "note" }) },
            { id: "change-status", group: "이 문의", label: "답변 상태 바꾸기", icon: SlidersHorizontal, keywords: "status 상태 종료 완료", movesFocus: true, run: () => dispatchWorkspaceCommand({ type: "open-panel", tab: "work", focus: "status" }) },
            { id: "open-ai", group: "이 문의", label: "AI 요약과 답변 초안 보기", icon: Sparkles, keywords: "ai 초안 요약", movesFocus: true, run: () => dispatchWorkspaceCommand({ type: "open-panel", tab: "ai" }) },
          ]
        : [];
    const tickets: PaletteItem[] = (ticketQuery.data ?? []).map((ticket) => ({
      id: `ticket-${ticket.id}`,
      group: "문의",
      label: ticket.title,
      icon: FileText,
      hint: (
        <span className="flex items-center gap-2">
          <span className="font-mono text-xs text-muted-foreground">{formatTicketNumber(ticket.ticket_number)}</span>
          <StatusBadge status={ticket.status as TicketStatus} className="h-5 px-1.5 text-[11px]" />
        </span>
      ),
      keywords: `${ticket.ticket_number}`,
      run: () => router.push(`/tickets/${ticket.id}`),
    }));
    const pages: PaletteItem[] = getNavGroups(profile.role).flatMap((group) =>
      group.items.map((item) => ({ id: `page-${item.href}`, group: "이동", label: item.label, icon: item.icon, keywords: `${group.label} ${item.href}`, run: () => router.push(item.href) })),
    );
    const general: PaletteItem[] = [
      { id: "theme", group: "설정", label: resolvedTheme === "dark" ? "라이트 모드로 바꾸기" : "다크 모드로 바꾸기", icon: MoonStar, keywords: "theme 테마 다크 라이트", run: () => setTheme(resolvedTheme === "dark" ? "light" : "dark") },
      { id: "shortcuts", group: "설정", label: "키보드 단축키 보기", icon: Keyboard, hint: <Kbd>?</Kbd>, keywords: "shortcut 단축키 도움말", run: () => dispatchWorkspaceCommand({ type: "open-shortcuts" }) },
    ];

    const needle = term.trim().toLowerCase();
    const matches = (item: PaletteItem) => !needle || `${item.label} ${item.keywords ?? ""}`.toLowerCase().includes(needle);
    // Ticket rows are already matched by the server query.
    return [...ticketActions.filter(matches), ...tickets, ...pages.filter(matches), ...general.filter(matches)];
  }, [isStaff, onTicket, ticketQuery.data, profile.role, router, resolvedTheme, setTheme, term]);

  const activeIndex = Math.min(active, Math.max(items.length - 1, 0));
  const activeItem = items[activeIndex];

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${activeIndex}"]`)?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!items.length) return;
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((activeIndex + step + items.length) % items.length);
    } else if (event.key === "Enter" && activeItem) {
      event.preventDefault();
      onRun(activeItem);
    }
  }

  let lastGroup = "";
  return (
    <>
      <div className="flex items-center gap-2 border-b border-border px-4">
        <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        <input
          autoFocus
          role="combobox"
          aria-expanded="true"
          aria-controls={listId}
          aria-activedescendant={activeItem ? `${listId}-${activeItem.id}` : undefined}
          aria-label="문의 번호, 제목 또는 메뉴 검색"
          placeholder={isStaff ? "SF-0012, 문의 제목, 메뉴 이름…" : "문의 제목이나 메뉴 이름…"}
          className="h-12 w-full bg-transparent text-[15px] outline-none placeholder:text-muted-foreground"
          value={term}
          onChange={(event) => {
            setTerm(event.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
        />
        {ticketQuery.isFetching ? <Loader2 className="size-4 shrink-0 animate-spin text-muted-foreground" aria-label="문의 검색 중" /> : null}
      </div>
      <div ref={listRef} id={listId} role="listbox" aria-label="명령" className="max-h-[min(60vh,26rem)] overflow-y-auto p-2">
        {items.length === 0 ? (
          <p className="px-3 py-8 text-center text-sm text-muted-foreground">
            {ticketQuery.isFetching || term.trim() !== searchTerm ? "찾는 중…" : "일치하는 문의나 메뉴가 없습니다."}
          </p>
        ) : (
          items.map((item, index) => {
            const heading = item.group !== lastGroup ? item.group : null;
            lastGroup = item.group;
            const Icon = item.icon;
            return (
              <div key={item.id}>
                {heading ? <p className="px-3 pt-2.5 pb-1 text-xs font-medium text-muted-foreground" aria-hidden="true">{heading}</p> : null}
                <div
                  id={`${listId}-${item.id}`}
                  role="option"
                  aria-selected={index === activeIndex}
                  data-index={index}
                  onMouseMove={() => setActive(index)}
                  onClick={() => onRun(item)}
                  className={cn("flex cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-sm", index === activeIndex && "bg-muted")}
                >
                  <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  {item.hint}
                  {index === activeIndex ? <CornerDownLeft className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" /> : null}
                </div>
              </div>
            );
          })
        )}
      </div>
      <div className="flex items-center gap-3 border-t border-border px-4 py-2 text-xs text-muted-foreground">
        <span className="flex items-center gap-1"><Kbd>↑</Kbd><Kbd>↓</Kbd> 이동</span>
        <span className="flex items-center gap-1"><Kbd>↵</Kbd> 실행</span>
        <span className="flex items-center gap-1"><Kbd>esc</Kbd> 닫기</span>
      </div>
    </>
  );
}

const shortcutGroups = (role: Role) => [
  { title: "어디서나", rows: [["⌘ K / Ctrl K", "명령 팔레트 열기"], ["/", "이 화면의 검색창으로 이동"], ["?", "단축키 보기"]] },
  ...(role === "customer"
    ? []
    : [
        { title: "문의 상세", rows: [["R", "고객 답변 쓰기"], ["N", "내부 메모 쓰기"]] },
        { title: "AI 검토", rows: [["J / K", "다음 · 이전 항목"], ["A", "AI 판단 확인"], ["E", "수정 후 확인"], ["X", "분석 제외"]] },
      ]),
];

function ShortcutHelp({ open, onOpenChange, role }: { open: boolean; onOpenChange: (open: boolean) => void; role: Role }) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/20 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <Dialog.Popup className="fixed top-1/2 left-1/2 z-50 grid w-[min(28rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 gap-4 rounded-xl bg-popover p-5 text-popover-foreground shadow-xl ring-1 ring-foreground/10 outline-none transition duration-150 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
          <Dialog.Title className="text-base font-semibold">키보드 단축키</Dialog.Title>
          <Dialog.Description className="-mt-2 text-sm text-muted-foreground">글자를 입력하는 중에는 한 글자 단축키가 동작하지 않습니다.</Dialog.Description>
          {shortcutGroups(role).map((group) => (
            <section key={group.title} className="grid gap-1.5">
              <h3 className="text-xs font-medium text-muted-foreground">{group.title}</h3>
              <dl className="grid gap-1">
                {group.rows.map(([keys, label]) => (
                  <div key={keys} className="flex items-center justify-between gap-3 text-sm">
                    <dt>{label}</dt>
                    <dd className="flex gap-1">
                      {keys.split(" / ").map((key) => (
                        <Kbd key={key}>{key}</Kbd>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
          <Dialog.Close className="justify-self-end rounded-md px-3 py-1.5 text-sm font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring">닫기</Dialog.Close>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** ⌘K command palette plus the global `?` and `/` shortcuts. Mounted once per workspace layout. */
export function CommandPalette({ profile }: { profile: Profile }) {
  const [open, setOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const skipFocusReturn = useRef(false);

  useWorkspaceCommand((command: WorkspaceCommand) => {
    if (command.type === "open-palette") setOpen(true);
    if (command.type === "open-shortcuts") setHelpOpen(true);
  });

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && !event.altKey && event.code === "KeyK") {
        event.preventDefault();
        setOpen((current) => !current);
        return;
      }
      if (isShortcutBlocked(event)) return;
      if (event.key === "?") {
        event.preventDefault();
        setHelpOpen(true);
      } else if (event.key === "/") {
        const search = document.querySelector<HTMLInputElement>("main input[type='search']");
        if (search) {
          event.preventDefault();
          search.focus();
          search.select();
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  function run(item: PaletteItem) {
    skipFocusReturn.current = Boolean(item.movesFocus);
    setOpen(false);
    // Let the dialog close first so the action's focus change is not undone.
    window.setTimeout(item.run, item.movesFocus ? 60 : 0);
  }

  return (
    <>
      <Dialog.Root
        open={open}
        onOpenChange={(next) => {
          if (next) skipFocusReturn.current = false;
          setOpen(next);
        }}
      >
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-50 bg-black/20 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 supports-backdrop-filter:backdrop-blur-[2px]" />
          <Dialog.Popup
            aria-label="명령 팔레트"
            finalFocus={() => !skipFocusReturn.current}
            className="fixed top-[12vh] left-1/2 z-50 w-[min(36rem,calc(100vw-2rem))] -translate-x-1/2 overflow-hidden rounded-xl bg-popover text-popover-foreground shadow-xl ring-1 ring-foreground/10 outline-none transition duration-150 data-ending-style:scale-[0.98] data-ending-style:opacity-0 data-starting-style:scale-[0.98] data-starting-style:opacity-0"
          >
            <PaletteBody profile={profile} onRun={run} />
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
      <ShortcutHelp open={helpOpen} onOpenChange={setHelpOpen} role={profile.role} />
    </>
  );
}
