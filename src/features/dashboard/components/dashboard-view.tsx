"use client";

import { AlertCircle, ShieldCheck } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AIDashboardInsights } from "@/features/ai/components/ai-dashboard-insights";
import type { Tables } from "@/types/database";

import { useDashboardStats } from "../hooks/use-dashboard-stats";
import { DashboardSkeleton } from "./dashboard-skeleton";
import { OperationsPreview } from "./operations-preview";

type DashboardViewProps = {
  profile: Pick<Tables<"profiles">, "id" | "email" | "name" | "role">;
};

function getRoleLabel(role: Tables<"profiles">["role"]) {
  return role === "agent" ? "상담원" : "관리자";
}

function getRoleDescription(role: Tables<"profiles">["role"]) {
  if (role === "agent") {
    return "내가 맡은 문의의 응답 필요 항목과 AI 검토 대상을 확인합니다.";
  }

  return "지원팀 전체의 응답 현황, AI 위험 신호, 담당자 부하를 확인합니다.";
}

export function DashboardView({ profile }: DashboardViewProps) {
  const statsQuery = useDashboardStats({ profile });

  return (
    <div className="mx-auto grid max-w-[1360px] gap-6 px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">{getRoleLabel(profile.role)}</Badge>
            <span className="text-sm text-muted-foreground">
              {profile.name}님
            </span>
          </div>
          <h1 className="mt-2 text-xl font-semibold text-foreground">
            {profile.role === "agent" ? "내 문의 처리 현황" : "오늘의 지원 운영"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {getRoleDescription(profile.role)}
          </p>
        </div>
      </div>

      {statsQuery.isLoading ? <DashboardSkeleton /> : null}

      {statsQuery.isError ? (
        <div role="alert" className="flex flex-wrap items-start gap-3 rounded-xl border border-danger-line bg-danger-soft p-4 text-sm text-danger">
          <AlertCircle className="mt-0.5 size-4" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="font-medium">문의 처리 현황을 불러오지 못했습니다.</p>
            <p className="mt-1">네트워크 연결을 확인한 뒤 다시 불러와 주세요.</p>
          </div>
          <Button size="sm" variant="outline" disabled={statsQuery.isFetching} onClick={() => void statsQuery.refetch()}>다시 불러오기</Button>
        </div>
      ) : null}

      {!statsQuery.isLoading && !statsQuery.isError && statsQuery.data ? (
        <OperationsPreview
          ctaHref="/tickets?status=answer_pending"
          ctaLabel={profile.role === "agent" ? "내 배정 문의" : "문의함"}
          emptyHref={profile.role === "customer" ? "/tickets/new" : "/tickets"}
          emptyLabel={profile.role === "customer" ? "문의 등록" : "문의함"}
          profileRole={profile.role}
          stats={statsQuery.data}
        />
      ) : null}

      <AIDashboardInsights profile={profile} />

      <p className="flex items-center gap-2 text-xs text-muted-foreground">
        <ShieldCheck className="size-4 text-success" aria-hidden="true" />
        {profile.role === "agent" ? "모든 수치는 내게 배정된 문의만 집계합니다." : "모든 수치는 지원팀 전체 문의를 집계합니다."}
      </p>
    </div>
  );
}
