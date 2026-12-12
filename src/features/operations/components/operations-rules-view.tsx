import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";

type Rule = {
  name: string;
  when: string;
  then: string;
  state: { label: string; on: boolean };
};

type ServiceSetting = {
  name: string;
  state: { label: string; on: boolean };
  detail: string;
};

function StateBadge({ state }: { state: { label: string; on: boolean } }) {
  return <Badge variant={state.on ? "success" : "neutral"}>{state.label}</Badge>;
}

export function OperationsRulesView({
  canViewServiceSettings,
  autoAnalysisEnabled,
  databaseConfigured,
  provider,
  threshold,
}: {
  canViewServiceSettings: boolean;
  autoAnalysisEnabled: boolean;
  databaseConfigured: boolean;
  provider: string;
  threshold: number;
}) {
  const rules: Rule[] = [
    {
      name: "접수 시 AI 분석",
      when: "고객이 새 문의를 등록하면",
      then: "문의 유형·감정·긴급도를 분류하고 요약과 답변 초안을 만듭니다.",
      state: autoAnalysisEnabled ? { label: "사용 중", on: true } : { label: "꺼짐", on: false },
    },
    {
      name: "위험 신호 검토",
      when: "환불·해지·보안·개인정보·법적 분쟁 같은 표현이 있으면",
      then: "AI 검토 대상으로 표시합니다. 우선순위와 담당자는 바꾸지 않습니다.",
      state: { label: "분석마다 적용", on: true },
    },
    {
      name: "낮은 신뢰도 검토",
      when: `신뢰도가 ${Math.round(threshold * 100)}% 미만이거나 분석 형식이 맞지 않으면`,
      then: "사람이 확인하고 고칠 수 있도록 AI 검토 대상으로 표시합니다.",
      state: { label: "분석마다 적용", on: true },
    },
    {
      name: "답변 완료 처리",
      when: "상담원이 고객에게 공개 답변을 보내면",
      then: "문의를 답변 완료로 바꾸고 활동 기록을 남깁니다. 내부 메모는 상태를 바꾸지 않습니다.",
      state: { label: "사용 중", on: true },
    },
  ];

  const services: ServiceSetting[] = [
    {
      name: "계정과 문의 저장",
      state: databaseConfigured ? { label: "설정됨", on: true } : { label: "설정 필요", on: false },
      detail: "로그인, 문의, 답변, 활동 기록을 저장합니다. 설정 여부만 표시하며 실시간 연결 검사는 아닙니다.",
    },
    {
      name: "AI 분석 방식",
      state: provider === "mock" ? { label: "규칙 기반", on: true } : { label: "지원하지 않는 설정", on: false },
      detail:
        provider === "mock"
          ? "정해진 규칙으로 예측 가능한 분석과 초안을 만듭니다. 외부 언어 모델은 호출하지 않습니다."
          : "현재 버전은 규칙 기반 분석만 지원합니다. 배포 환경의 AI_PROVIDER 값을 확인하세요.",
    },
  ];

  return (
    <div className="mx-auto grid max-w-[1100px] gap-8 px-3 py-5 sm:px-4 lg:px-6">
      <header>
        <h1 className="text-xl font-semibold">운영 규칙</h1>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">
          문의가 들어오고 처리되는 동안 자동으로 적용되는 규칙입니다. 규칙은 표시와 분류만 하고,
          고객에게 보내는 답변과 담당자·우선순위 변경은 항상 사람이 결정합니다.
        </p>
      </header>

      <section aria-labelledby="rules-heading" className="grid gap-3">
        <h2 id="rules-heading" className="text-sm font-semibold text-muted-foreground">업무 규칙</h2>
        <ol className="divide-y rounded-lg border bg-card">
          {rules.map((rule) => (
            <li key={rule.name} className="grid gap-3 p-4 sm:grid-cols-[9rem_1fr_7rem] sm:items-start sm:gap-5 sm:p-5">
              <p className="font-medium">{rule.name}</p>
              <div className="grid gap-1.5 text-sm leading-6 sm:grid-cols-[minmax(0,1fr)_1rem_minmax(0,1fr)] sm:items-start sm:gap-3">
                <p><span className="mr-1.5 text-xs font-medium text-muted-foreground">조건</span>{rule.when}</p>
                <ArrowRight className="mt-1.5 hidden size-4 text-muted-foreground sm:block" aria-hidden="true" />
                <p><span className="mr-1.5 text-xs font-medium text-muted-foreground">동작</span>{rule.then}</p>
              </div>
              <span className="sm:justify-self-end"><StateBadge state={rule.state} /></span>
            </li>
          ))}
        </ol>
        <div>
          <Link href="/tickets/ai-review" className={buttonVariants({ variant: "outline", size: "sm" })}>
            AI 검토 대상 보기
          </Link>
        </div>
      </section>

      {canViewServiceSettings ? (
        <section aria-labelledby="services-heading" className="grid gap-3">
          <h2 id="services-heading" className="text-sm font-semibold text-muted-foreground">서비스 설정</h2>
          <div className="divide-y rounded-lg border bg-card">
            {services.map((service) => (
              <div key={service.name} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6 sm:p-5">
                <div>
                  <p className="font-medium">{service.name}</p>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">{service.detail}</p>
                </div>
                <StateBadge state={service.state} />
              </div>
            ))}
          </div>
          <p className="text-sm text-muted-foreground">
            이메일 수신함, Slack 알림, 외부 CRM 연결은 제공하지 않습니다. 설정 변경은 배포 환경 변수에서 관리합니다.
          </p>
        </section>
      ) : null}
    </div>
  );
}
