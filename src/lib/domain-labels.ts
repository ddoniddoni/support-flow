import type {
  AICategory,
  AIIntent,
  AISentiment,
  AIUrgency,
  Role,
  TicketPriority,
  TicketStatus,
} from "@/types/domain";

/** Customer-facing language: open and in_progress both read as "waiting for an answer". */
export const statusLabels: Record<TicketStatus, string> = {
  open: "답변 대기",
  in_progress: "답변 대기",
  resolved: "답변 완료",
  closed: "종료",
};

export const priorityLabels: Record<TicketPriority, string> = {
  low: "낮음",
  medium: "보통",
  high: "높음",
  urgent: "긴급",
};

export const categoryLabels: Record<AICategory, string> = {
  account: "계정",
  billing: "결제",
  technical: "기술 지원",
  product: "제품 문의",
  shipping: "배송",
  refund: "환불",
  complaint: "불만",
  other: "기타",
};

export function getCategoryLabel(category: string) {
  return categoryLabels[category as AICategory] ?? category;
}

export const sentimentLabels: Record<AISentiment, string> = {
  positive: "긍정",
  neutral: "중립",
  negative: "부정",
};

export const urgencyLabels: Record<AIUrgency, string> = {
  low: "낮음",
  medium: "보통",
  high: "높음",
  critical: "매우 높음",
};

export const intentLabels: Record<AIIntent, string> = {
  question: "일반 문의",
  complaint: "불만 제기",
  refund_request: "환불 요청",
  bug_report: "오류 신고",
  account_help: "계정 도움",
  billing_issue: "결제 문제",
  cancellation_request: "해지 요청",
  feature_request: "기능 요청",
  praise: "칭찬",
  other: "기타",
};

export const roleLabels: Record<Role, string> = {
  customer: "고객",
  agent: "상담원",
  admin: "관리자",
};
