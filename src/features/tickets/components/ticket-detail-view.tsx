"use client";

import { AlertCircle } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

import { EmptyState } from "@/components/common/empty-state";
import { Button, buttonVariants } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { useIsDesktop } from "@/hooks/use-is-desktop";
import { isShortcutBlocked } from "@/lib/keyboard";
import { useWorkspaceCommand } from "@/lib/workspace-commands";
import { AttachmentList } from "@/features/attachments/attachment-list";
import { recordDemoEvent } from "@/features/demo/demo-missions";
import { CustomerFeedback } from "@/features/feedback/customer-feedback";
import { TicketReadReceipt } from "@/features/notifications/ticket-read-receipt";
import type { Tables } from "@/types/database";

import { useAgents } from "../hooks/use-agents";
import { useTicket } from "../hooks/use-ticket";
import type { TicketDetailData } from "../types";
import { CustomerTicketConversation } from "./customer-ticket-conversation";
import { CustomerTicketProgress } from "./customer-ticket-progress";
import { CustomerComposer, TicketComposer, type TicketComposerHandle } from "./ticket-composer";
import { TicketDetailHeader } from "./ticket-detail-header";
import { TicketDetailSkeleton } from "./ticket-detail-skeleton";
import { TicketSidePanel, type PanelTab } from "./ticket-side-panel";
import { TicketTimeline } from "./ticket-timeline";

type Profile = Pick<Tables<"profiles">, "id" | "role">;

type TicketDetailViewProps = {
  ticketId: string;
  profile: Profile;
};

function StaffTicketWorkspace({ data, profile }: { data: TicketDetailData & { ticket: NonNullable<TicketDetailData["ticket"]> }; profile: Profile }) {
  const { ticket } = data;
  const composerRef = useRef<TicketComposerHandle>(null);
  const isDesktop = useIsDesktop();
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelTab, setPanelTab] = useState<PanelTab>(ticket.ai_needs_review ? "ai" : "work");
  const agentsQuery = useAgents(profile.role === "admin");

  function openPanel(tab: PanelTab, focus?: "status") {
    setPanelTab(tab);
    if (!isDesktop) setPanelOpen(true);
    if (!focus) return;
    // The tab (and on mobile the sheet) renders after this call; wait a few frames for the field.
    let frames = 0;
    const tryFocus = () => {
      const field = document.getElementById(focus);
      if (field) field.focus();
      else if (frames++ < 30) window.requestAnimationFrame(tryFocus);
    };
    window.requestAnimationFrame(tryFocus);
  }

  useWorkspaceCommand((command) => {
    if (command.type === "compose") composerRef.current?.focus(command.mode);
    if (command.type === "open-panel") openPanel(command.tab, command.focus);
  });

  // R / N jump into the composer, like the command palette actions.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (isShortcutBlocked(event)) return;
      // event.code is the physical key, so this also works with a Korean input method on.
      if (event.code !== "KeyR" && event.code !== "KeyN") return;
      event.preventDefault();
      composerRef.current?.focus(event.code === "KeyR" ? "reply" : "note");
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const latestReplyOrder = Math.max(0, ...data.replies.map((reply) => reply.reply_order));
  const lastStaffReply = data.replies.findLast((reply) => reply.author_role !== "customer");
  const hasPublicReply = data.replies.length > 0 && data.replies[data.replies.length - 1].author_role !== "customer";

  // Logs store person ids; resolve the ones this page already knows about.
  const people = useMemo(() => {
    const map = new Map<string, string>();
    agentsQuery.data?.forEach((agent) => map.set(agent.id, agent.name));
    [...data.replies, ...data.internalNotes].forEach((reply) => {
      if (reply.author) map.set(reply.author_id, reply.author.name);
    });
    if (ticket.customer_id && ticket.customer) map.set(ticket.customer_id, ticket.customer.name);
    if (ticket.assignee_id && ticket.assignee) map.set(ticket.assignee_id, ticket.assignee.name);
    return map;
  }, [agentsQuery.data, data.replies, data.internalNotes, ticket]);

  function insertReplyDraft(draft: string) {
    recordDemoEvent("ai-draft-used");
    if (isDesktop) {
      composerRef.current?.useDraft(draft);
      return;
    }
    // Let the sheet finish closing so it does not take focus back from the composer.
    setPanelOpen(false);
    window.setTimeout(() => composerRef.current?.useDraft(draft), 250);
  }

  const sidePanel = (
    <TicketSidePanel
      ticket={ticket}
      profile={profile}
      hasPublicReply={hasPublicReply}
      latestReplyOrder={latestReplyOrder}
      onUseReplyDraft={insertReplyDraft}
      tab={panelTab}
      onTabChange={setPanelTab}
    />
  );

  return (
    <div className="mx-auto grid max-w-[1360px] gap-6 px-4 py-6 sm:px-6 lg:px-8">
      <TicketReadReceipt key={profile.id} ticketId={ticket.id} replyOrder={latestReplyOrder} />
      <TicketDetailHeader ticket={ticket} isCustomer={false} onOpenPanel={isDesktop ? undefined : () => setPanelOpen(true)} />

      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="grid min-w-0 content-start gap-6">
          <TicketTimeline
            ticket={ticket}
            replies={data.replies}
            internalNotes={data.internalNotes}
            logs={data.logs}
            attachments={data.attachments}
            people={people}
          />
          {lastStaffReply ? (
            <CustomerFeedback key={lastStaffReply.id} ticketId={ticket.id} replyId={lastStaffReply.id} profileId={profile.id} isCustomer={false} canRate={false} />
          ) : null}
          <TicketComposer ticketId={ticket.id} profile={profile} latestReplyOrder={latestReplyOrder} composerRef={composerRef} />
        </div>

        {isDesktop ? (
          <aside aria-label="처리와 AI" className="sticky top-4 max-h-[calc(100dvh-2rem)] self-start overflow-y-auto rounded-xl border border-border bg-card px-4 pt-2 pb-5">
            {sidePanel}
          </aside>
        ) : (
          <Sheet open={panelOpen} onOpenChange={setPanelOpen}>
            <SheetContent side="right" className="overflow-y-auto px-4 pt-3 pb-6 data-[side=right]:w-full data-[side=right]:sm:max-w-md">
              <SheetTitle className="sr-only">처리와 AI</SheetTitle>
              {sidePanel}
            </SheetContent>
          </Sheet>
        )}
      </div>
    </div>
  );
}

function CustomerTicketView({ data, profile }: { data: TicketDetailData & { ticket: NonNullable<TicketDetailData["ticket"]> }; profile: Profile }) {
  const { ticket } = data;
  const latestReplyOrder = Math.max(0, ...data.replies.map((reply) => reply.reply_order));
  const lastStaffReply = data.replies.findLast((reply) => reply.author_role !== "customer");
  const hasPublicReply = data.replies.length > 0 && data.replies[data.replies.length - 1].author_role !== "customer";

  return (
    <div className="mx-auto grid max-w-[960px] gap-6 px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
      <TicketReadReceipt key={profile.id} ticketId={ticket.id} replyOrder={latestReplyOrder} />
      <TicketDetailHeader ticket={ticket} isCustomer />
      <CustomerTicketProgress ticket={ticket} hasStaffReply={!!lastStaffReply} latestStaffReplyId={lastStaffReply?.id} />

      <section aria-labelledby="customer-original-heading" className="rounded-xl border border-border bg-card p-5">
        <h2 id="customer-original-heading" className="mb-3 text-base font-semibold">
          내가 남긴 문의
        </h2>
        <p className="max-w-[72ch] whitespace-pre-wrap break-words text-base leading-7 text-foreground">{ticket.content}</p>
        <AttachmentList attachments={data.attachments.filter((file) => !file.reply_id)} />
      </section>

      <CustomerTicketConversation replies={data.replies} attachments={data.attachments} />

      {lastStaffReply ? (
        <CustomerFeedback
          key={lastStaffReply.id}
          ticketId={ticket.id}
          replyId={lastStaffReply.id}
          profileId={profile.id}
          isCustomer
          canRate={hasPublicReply && (ticket.status === "resolved" || ticket.status === "closed")}
        />
      ) : null}

      <CustomerComposer ticketId={ticket.id} profile={profile} latestReplyOrder={latestReplyOrder} />
    </div>
  );
}

export function TicketDetailView({ ticketId, profile }: TicketDetailViewProps) {
  const ticketQuery = useTicket({ ticketId, profile });

  if (ticketQuery.isLoading) {
    return <TicketDetailSkeleton isCustomer={profile.role === "customer"} />;
  }

  if (ticketQuery.isError) {
    return (
      <div className="mx-auto mt-6 max-w-3xl rounded-lg border border-danger-line bg-danger-soft p-4 text-sm text-danger">
        <div className="flex gap-3">
          <AlertCircle className="mt-0.5 size-4" aria-hidden="true" />
          <div>
            <p className="font-medium">문의 상세 정보를 불러오지 못했습니다.</p>
            <p className="mt-1">네트워크 상태를 확인한 뒤 다시 시도해 주세요.</p>
            <Button type="button" variant="outline" className="mt-3" disabled={ticketQuery.isFetching} onClick={() => void ticketQuery.refetch()}>
              다시 시도
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const data = ticketQuery.data;
  if (!data?.ticket) {
    return (
      <EmptyState
        title="문의를 찾을 수 없습니다"
        description="존재하지 않는 문의이거나 현재 계정으로 접근할 수 없는 문의입니다."
        action={
          <Link className={buttonVariants({ className: "w-full sm:w-auto" })} href="/tickets">
            문의함으로 이동
          </Link>
        }
      />
    );
  }

  const loaded = { ...data, ticket: data.ticket };
  return profile.role === "customer" ? (
    <CustomerTicketView key={ticketId} data={loaded} profile={profile} />
  ) : (
    <StaffTicketWorkspace key={ticketId} data={loaded} profile={profile} />
  );
}
