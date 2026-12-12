"use client";
import { useState } from "react";
import Image from "next/image";
import { Inbox, LayoutDashboard, MessagesSquare, ShieldCheck, ArrowUpRight } from "lucide-react";
import styles from "./supportflow-home.module.css";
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
    <div className={styles.productTour}>
      <div
        className={styles.tourControls}
        role="group"
        aria-label="제품 미리보기 화면 선택"
      >
        {views.map((view) => (
          <button
            key={view.id}
            type="button"
            aria-pressed={selected.id === view.id}
            aria-controls="product-preview"
            onClick={() => setSelected(view)}
          >
            <view.icon size={18} aria-hidden="true" />
            {view.label}
          </button>
        ))}
      </div>
      <div className={styles.tourCaption} aria-live="polite">
        <div>
          <h3>{selected.title}</h3>
          <p>{selected.text}</p>
        </div>
        <a
          href={selected.src}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${selected.label} 이미지 크게 보기 (새 탭)`}
        >
          크게 보기
          <ArrowUpRight size={15} aria-hidden="true" />
        </a>
      </div>
      <figure id="product-preview" className={styles.productFrame}>
        <div className={styles.windowBar}>
          <span />
          <span />
          <span />
          <p>SupportFlow / {selected.label}</p>
          <small>제품 미리보기</small>
        </div>
        <div className={styles.screenImage}>
          <Image
            key={selected.id}
            src={selected.src}
            alt={selected.alt}
            width={1440}
            height={980}
            sizes="(max-width: 1200px) 94vw, 1120px"
            className={styles.screenshot}
          />
        </div>
        <figcaption>데모 데이터가 포함된 제품 화면입니다.</figcaption>
      </figure>
    </div>
  );
}
