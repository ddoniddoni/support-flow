"use client";

import { useQueryClient } from "@tanstack/react-query";
import { LockKeyhole, Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { useImperativeHandle, useRef, useState, type Ref } from "react";
import { flushSync } from "react-dom";

import { Tabs, TabsList, TabsPanel, TabsTab } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import type { Tables } from "@/types/database";

import type { TicketListItem } from "../types";
import { TicketReplyForm, type ReplyComposerHandle } from "./ticket-reply-form";

export type ComposerMode = "reply" | "note";
export type TicketComposerHandle = {
  useDraft: (draft: string) => void;
  focus: (mode: ComposerMode) => void;
};

const nextAfterSendKey = "supportflow:composer:next-after-send";

/**
 * Next ticket after `ticketId` in the inbox list the user last looked at, preferring
 * tickets that still wait for a reply. Falls back to the inbox when the list is unknown.
 */
function findNextTicketHref(queryClient: ReturnType<typeof useQueryClient>, ticketId: string) {
  const lists = queryClient
    .getQueriesData<{ tickets?: TicketListItem[] }>({ queryKey: ["tickets"] })
    .map(([key, data]) => ({ tickets: Array.isArray(data?.tickets) ? data.tickets : [], updatedAt: queryClient.getQueryState(key)?.dataUpdatedAt ?? 0 }))
    .filter((list) => list.tickets.some((ticket) => ticket.id === ticketId))
    .sort((a, b) => b.updatedAt - a.updatedAt);
  const list = lists[0]?.tickets;
  if (!list) return "/tickets";
  const rest = list.slice(list.findIndex((ticket) => ticket.id === ticketId) + 1);
  const next = rest.find((ticket) => ticket.status === "open" || ticket.status === "in_progress") ?? rest[0];
  return next ? `/tickets/${next.id}` : "/tickets";
}

function readNextAfterSend() {
  try {
    return window.localStorage.getItem(nextAfterSendKey) === "1";
  } catch {
    return false;
  }
}

export function TicketComposer({
  ticketId,
  profile,
  latestReplyOrder,
  composerRef,
}: {
  ticketId: string;
  profile: Pick<Tables<"profiles">, "id" | "role">;
  latestReplyOrder: number;
  composerRef?: Ref<TicketComposerHandle>;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const replyRef = useRef<ReplyComposerHandle>(null);
  const [mode, setMode] = useState<ComposerMode>("reply");
  const [nextAfterSend, setNextAfterSend] = useState(readNextAfterSend);

  useImperativeHandle(composerRef, () => ({
    useDraft(draft) {
      // The reply form must be visible before it can focus the inserted draft.
      flushSync(() => setMode("reply"));
      replyRef.current?.useDraft(draft);
    },
    focus(target) {
      flushSync(() => setMode(target));
      const field = document.getElementById(target === "reply" ? "reply-content" : "internal-note-content");
      field?.focus();
      field?.scrollIntoView({ block: "center" });
    },
  }));

  function toggleNextAfterSend(checked: boolean) {
    setNextAfterSend(checked);
    try {
      window.localStorage.setItem(nextAfterSendKey, checked ? "1" : "0");
    } catch {
      // Storage may be unavailable in private mode; the choice still applies to this page.
    }
  }

  return (
    <section
      aria-label="답변 작성"
      className={cn(
        "rounded-xl border bg-card transition-colors",
        mode === "note" ? "border-note-line/70 bg-[color-mix(in_oklab,var(--tone-note-bg)_35%,var(--card))]" : "border-border",
      )}
    >
      <Tabs value={mode} onValueChange={(value) => setMode(value as ComposerMode)}>
        <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2 px-4 pt-2">
          <TabsList className="border-b-0">
            <TabsTab value="reply">
              <Send aria-hidden="true" />고객 답변
            </TabsTab>
            <TabsTab value="note" className="data-active:border-note-line data-active:text-note">
              <LockKeyhole aria-hidden="true" />내부 메모
            </TabsTab>
          </TabsList>
          {mode === "reply" ? (
            <label className="mb-2 inline-flex cursor-pointer items-center gap-2 text-[13px] text-muted-foreground">
              <input
                type="checkbox"
                className="size-4 accent-[var(--primary)]"
                checked={nextAfterSend}
                onChange={(event) => toggleNextAfterSend(event.currentTarget.checked)}
              />
              보낸 뒤 다음 문의 열기
            </label>
          ) : null}
        </div>
        <div className="border-t border-border/70 p-4">
          {/* Both forms stay mounted so each keeps its own draft and attachments. */}
          <TabsPanel value="reply" keepMounted>
            <TicketReplyForm
              key={`${profile.id}:${ticketId}:public`}
              latestReplyOrder={latestReplyOrder}
              ticketId={ticketId}
              profile={profile}
              isInternal={false}
              composerRef={replyRef}
              onSent={() => {
                if (nextAfterSend) router.push(findNextTicketHref(queryClient, ticketId));
              }}
            />
          </TabsPanel>
          <TabsPanel value="note" keepMounted>
            <TicketReplyForm
              key={`${profile.id}:${ticketId}:internal`}
              latestReplyOrder={latestReplyOrder}
              ticketId={ticketId}
              profile={profile}
              isInternal
            />
          </TabsPanel>
        </div>
      </Tabs>
    </section>
  );
}

/** Customers only send follow-up messages, so their composer has no mode switch. */
export function CustomerComposer({
  ticketId,
  profile,
  latestReplyOrder,
}: {
  ticketId: string;
  profile: Pick<Tables<"profiles">, "id" | "role">;
  latestReplyOrder: number;
}) {
  return (
    <section id="customer-reply-composer" aria-labelledby="customer-composer-heading" className="scroll-mt-6 rounded-xl border border-border bg-card p-5">
      <h2 id="customer-composer-heading" className="text-base font-semibold">
        추가로 문의하기
      </h2>
      <p className="mt-1 mb-4 text-sm leading-6 text-muted-foreground">
        궁금한 점이나 추가 정보를 남겨 주세요. 답변 완료나 종료된 문의도 다시 접수됩니다.
      </p>
      <TicketReplyForm key={`${profile.id}:${ticketId}:public`} latestReplyOrder={latestReplyOrder} ticketId={ticketId} profile={profile} isInternal={false} />
    </section>
  );
}
