import type { Metadata } from "next";
import { SupportFlowHome } from "@/features/landing/components/supportflow-home";

export const metadata: Metadata = {
  title: "SupportFlow | AI는 초안을 쓰고, 답장은 사람이 보냅니다",
  description:
    "B2B 지원팀을 위한 문의 관리 도구. 문의 요약·분류·답변 초안은 AI가 제안하고, 상담원이 확인한 답변만 고객에게 나갑니다.",
};

export default function Home() {
  return <SupportFlowHome />;
}
