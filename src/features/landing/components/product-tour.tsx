"use client";

import { useState } from "react";
import Image from "next/image";
import { ArrowUpRight, Inbox, LayoutDashboard, MessagesSquare, ShieldCheck } from "lucide-react";

import { cn } from "@/lib/utils";

const views = [
  {
    id: "tickets",
    icon: Inbox,
    label: "문의함",
    title: "지금 처리할 양부터, 한눈에.",
    text: "답변 대기 · 기한 임박 · AI 검토 필요 · 미배정 보기에 건수가 함께 보이고, 고른 조건은 지울 수 있는 칩으로 남아요.",
    src: "/landing/screenshots/tickets.png",
    alt: "보기 탭과 건수, 필터 칩, 응답 기한 띠와 AI 제안 칩이 표시된 SupportFlow 문의함",
  },
  {
    id: "detail",
    icon: MessagesSquare,
    label: "문의 상세",
    title: "대화와 기록을 한 줄로, 답장은 바로 아래에서.",
    text: "고객 메시지, 답변, 내부 메모, 활동 기록을 하나의 타임라인으로 보고, 오른쪽 패널에서 상태와 AI 요약을 확인하세요.",
    src: "/landing/screenshots/ticket-detail.png",
    alt: "처리 기록 타임라인과 고객 답변·내부 메모 작성창, 처리·AI·고객 탭이 있는 SupportFlow 문의 상세",
  },
  {
    id: "ai-review",
    icon: ShieldCheck,
    label: "AI 검토",
    title: "AI 제안은 점선, 사람이 확인하면 실선.",
    text: "검토가 필요한 AI 판단을 원문 근거와 나란히 보고, 확인 · 수정 · 제외하면 다음 항목이 바로 열려요.",
    src: "/landing/screenshots/ai-review.png",
    alt: "검토 목록과 위험 신호가 표시된 원문, AI 제안과 현재 값 비교표가 있는 SupportFlow AI 검토 작업대",
  },
  {
    id: "dashboard",
    icon: LayoutDashboard,
    label: "대시보드",
    title: "개별 문의를 넘어, 팀 전체의 흐름까지.",
    text: "오늘 접수와 보낸 답변을 어제와 비교하고, 먼저 응답할 문의와 상담원별 부하로 팀의 다음 행동을 정하세요.",
    src: "/landing/screenshots/dashboard.png",
    alt: "전일 대비 지표, 우선 응답할 문의, 확인할 항목과 상담원 현황이 있는 SupportFlow 운영 대시보드",
  },
];

export function ProductTour() {
  const [selected, setSelected] = useState(views[0]);
  return (
    <div className="mt-10 grid gap-6">
      <div className="flex flex-wrap gap-2" role="group" aria-label="제품 미리보기 화면 선택">
        {views.map((view) => {
          const active = selected.id === view.id;
          return (
            <button
              key={view.id}
              type="button"
              aria-pressed={active}
              aria-controls="product-preview"
              onClick={() => setSelected(view)}
              className={cn(
                "inline-flex h-10 items-center gap-2 rounded-lg border px-4 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                active
                  ? "border-foreground bg-foreground text-background"
                  : "border-border bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              <view.icon className="size-4" aria-hidden="true" />
              {view.label}
            </button>
          );
        })}
      </div>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between" aria-live="polite">
        <div>
          <h3 className="text-lg font-semibold">{selected.title}</h3>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">{selected.text}</p>
        </div>
        <a
          href={selected.src}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${selected.label} 이미지 크게 보기 (새 탭)`}
          className="inline-flex shrink-0 items-center gap-1 text-sm font-medium text-primary hover:underline"
        >
          크게 보기
          <ArrowUpRight className="size-4" aria-hidden="true" />
        </a>
      </div>
      <figure id="product-preview" className="overflow-hidden rounded-xl border border-border bg-card shadow-[0_16px_40px_-28px_rgb(26_29_33/0.35)]">
        <Image
          key={selected.id}
          src={selected.src}
          alt={selected.alt}
          width={1440}
          height={980}
          sizes="(max-width: 1240px) 94vw, 1136px"
          className="block h-auto w-full"
        />
      </figure>
    </div>
  );
}
