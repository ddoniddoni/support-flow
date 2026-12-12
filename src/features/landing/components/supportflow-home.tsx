import Link from "next/link";
import {
  Activity,
  ArrowDown,
  ArrowRight,
  ChevronDown,
  Clock3,
  Inbox,
  MessageSquareText,
  PenLine,
  StickyNote,
  UsersRound,
} from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { demoAccounts } from "@/features/demo/demo-accounts";
import { demoMissions } from "@/features/demo/demo-missions";
import { cn } from "@/lib/utils";

import { HeroWorkbench } from "./hero-workbench";
import { ProductTour } from "./product-tour";

const container = "mx-auto w-full max-w-[1200px] px-5 sm:px-8";
const sectionTitle = "text-2xl font-bold leading-snug tracking-[-0.02em] text-foreground sm:text-[32px]";

function Brand() {
  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap text-lg font-bold tracking-[-0.02em]">
      <span className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
        <Activity className="size-4" aria-hidden="true" />
      </span>
      SupportFlow
    </span>
  );
}

function DemoLink({ className }: { className?: string }) {
  return (
    <Link href="/login" className={cn(buttonVariants({ size: "lg" }), "h-11 px-5 text-[15px]", className)}>
      데모 시작하기
      <ArrowRight aria-hidden="true" />
    </Link>
  );
}

const roleIcons = { customer: MessageSquareText, agent: Inbox, admin: UsersRound } as const;
/** What each role gets done; the steps come from the in-app demo missions. */
const roleGoals = {
  customer: "문의하고 답변 받기",
  agent: "AI 초안을 검토해 답변하기",
  admin: "AI 판단을 검토하고 업무 배정하기",
} as const;

const details = [
  {
    icon: Clock3,
    title: "약속한 시간 안에",
    text: "우선순위별 응답 기한을 영업시간과 휴일에 맞춰 계산합니다. 기한이 다가오면 담당자에게, 지나면 관리자에게도 알립니다.",
    sample: (
      <div className="grid gap-1.5">
        <p className="flex justify-between text-xs">
          <span className="font-medium text-warning">
            <span className="font-mono tabular-nums">48</span>분 남음
          </span>
          <span className="text-muted-foreground">긴급 · 목표 <span className="font-mono tabular-nums">4</span>시간</span>
        </p>
        <span className="block h-1 overflow-hidden rounded-full bg-muted">
          <span className="block h-full w-[80%] rounded-full bg-warning" />
        </span>
      </div>
    ),
  },
  {
    icon: PenLine,
    title: "두 사람이 같은 답장을 쓰지 않게",
    text: "같은 문의를 누가 쓰고 있는지 보여 주고, 쓰는 사이 고객이 새 메시지를 보내면 전송 전에 다시 확인하게 합니다.",
    sample: (
      <p className="flex w-fit items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs">
        <span aria-hidden="true" className="size-1.5 rounded-full bg-success" />
        서지민 님이 답변을 쓰는 중
      </p>
    ),
  },
  {
    icon: StickyNote,
    title: "고객에게 보일 것만 보이게",
    text: "고객 답변과 내부 메모를 다른 색으로 나눕니다. 내부 메모와 AI 분석은 고객 화면에 나타나지 않습니다.",
    sample: (
      <p className="rounded-md border border-note-line bg-note-soft px-3 py-2 text-xs leading-5 text-note">
        <span className="font-medium">내부 메모</span> · 결제팀에 중복 청구 건 전달함
      </p>
    ),
  },
];

const questions = [
  {
    title: "AI가 고객에게 자동으로 답장하나요?",
    answer:
      "아니요. AI는 문의 요약, 분류, 긴급도, 답변 초안을 제안만 합니다. 상담원이 확인하고 직접 보낸 답변만 고객에게 공개됩니다. 신뢰도가 낮거나 환불·해지·법적 분쟁 같은 표현이 있으면 AI 검토 목록에 따로 올라옵니다.",
  },
  {
    title: "고객과 상담원은 같은 화면을 쓰나요?",
    answer:
      "역할마다 화면이 다릅니다. 고객은 문의 등록과 내 문의 확인을, 상담원은 배정된 문의 처리를, 관리자는 전체 문의와 팀 운영을 맡습니다. 내부 메모와 AI 분석은 고객에게 보이지 않습니다.",
  },
  {
    title: "응답 목표를 우리 팀 운영시간에 맞출 수 있나요?",
    answer:
      "관리자가 우선순위별 응답 목표와 운영 요일·시간, 휴일을 정할 수 있습니다. 기한이 가까워지거나 지나면 담당자와 관리자에게 앱 안에서 알립니다.",
  },
  {
    title: "데모에서 실제 AI를 쓰나요?",
    answer:
      "데모는 외부 언어 모델 대신 정해진 규칙으로 분석하는 모드로 동작해서, 같은 문의에는 늘 같은 결과가 나옵니다. 공용 계정이니 실제 개인정보 대신 테스트 내용을 써 주세요. 데모 데이터는 매일 04:00에 처음 상태로 돌아갑니다.",
  },
];

export function SupportFlowHome() {
  return (
    <div className="min-h-screen bg-background text-foreground [word-break:keep-all]">
      <a
        href="#main-content"
        className="fixed left-4 top-[-80px] z-50 rounded-md bg-card px-4 py-2.5 text-sm font-medium text-primary shadow focus:top-3"
      >
        본문으로 바로가기
      </a>

      <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur">
        <div className={cn(container, "flex h-16 items-center justify-between gap-6")}>
          <Link href="/" aria-label="SupportFlow 홈" className="rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
            <Brand />
          </Link>
          <nav aria-label="홈페이지 메뉴" className="hidden items-center gap-7 text-sm text-muted-foreground md:flex">
            <a href="#product" className="hover:text-foreground">제품 화면</a>
            <a href="#roles" className="hover:text-foreground">역할별 체험</a>
            <a href="#faq" className="hover:text-foreground">자주 묻는 질문</a>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/login" className={cn(buttonVariants({ variant: "ghost" }), "hidden sm:inline-flex dark:bg-transparent")}>
              로그인
            </Link>
            <Link href="/login" className={buttonVariants()}>
              데모 시작하기
              <ArrowRight aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <main id="main-content">
        <section className="border-b border-border">
          <div className={cn(container, "grid items-start gap-12 py-14 sm:py-20 xl:grid-cols-[minmax(0,1fr)_minmax(0,500px)] xl:gap-14 xl:py-24")}>
            <div className="xl:pt-6">
              <h1 className="text-[38px] font-bold leading-[1.28] tracking-[-0.035em] sm:text-[52px]">
                AI는{" "}
                <span className="underline decoration-ai-line decoration-dashed decoration-[3px] underline-offset-[12px]">초안</span>을 쓰고,
                <br />
                답장은{" "}
                <span className="underline decoration-foreground decoration-[3px] underline-offset-[12px]">사람</span>이 보냅니다.
              </h1>
              <p className="mt-7 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
                SupportFlow는 B2B 지원팀의 문의 관리 도구입니다. 문의 요약·분류·답변 초안은 AI가 점선으로 제안하고, 상담원이 확인한 것만 실선이 되어 고객에게 나갑니다.
              </p>
              <div className="mt-9 flex flex-wrap items-center gap-3">
                <DemoLink />
                <a href="#product" className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-11 px-5 text-[15px]")}>
                  제품 화면 보기
                  <ArrowDown aria-hidden="true" />
                </a>
              </div>
              <p className="mt-5 text-sm leading-6 text-muted-foreground">
                가입 없이 고객 · 상담원 · 관리자 계정으로 둘러볼 수 있습니다.
              </p>
            </div>
            <HeroWorkbench />
          </div>
        </section>

        <section id="product" className="scroll-mt-20 py-20 lg:py-28">
          <div className={container}>
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-end">
              <h2 className={sectionTitle}>지원팀이 하루 종일 여는 네 화면</h2>
              <p className="max-w-xl text-base leading-7 text-muted-foreground lg:justify-self-end">
                데모 데이터가 들어 있는 실제 화면입니다. 어떤 문의부터 답할지, AI 판단을 어디서 확인할지, 팀 전체가 어떻게 돌아가는지 보세요.
              </p>
            </div>
            <ProductTour />
          </div>
        </section>

        <section id="roles" className="scroll-mt-20 border-y border-border bg-card py-20 lg:py-28">
          <div className={container}>
            <h2 className={sectionTitle}>역할을 골라 바로 들어가 보세요</h2>
            <p className="mt-3 max-w-2xl text-base leading-7 text-muted-foreground">
              공용 데모 계정이 입력된 로그인 화면으로 이동합니다. 들어가면 화면 위에 같은 체험 순서가 표시됩니다.
            </p>
            <ul className="mt-10 grid gap-4 md:grid-cols-3">
              {demoAccounts.map((account) => {
                const Icon = roleIcons[account.role];
                const mission = demoMissions[account.role];
                return (
                  <li key={account.role} className="flex flex-col rounded-xl border border-border bg-background p-6">
                    <p className="flex items-center gap-2 text-sm font-medium text-primary">
                      <Icon className="size-4" aria-hidden="true" />
                      {account.label}
                    </p>
                    <h3 className="mt-3 text-lg font-semibold leading-7">{roleGoals[account.role]}</h3>
                    <ol className="mt-5 grid gap-2.5 text-sm">
                      {mission.steps.map((step, index) => (
                        <li key={step.event} className="flex items-center gap-3">
                          <span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-full border border-border bg-card font-mono text-xs tabular-nums text-muted-foreground">
                            {index + 1}
                          </span>
                          {step.label}
                        </li>
                      ))}
                    </ol>
                    <Link
                      href={`/login?demo=${account.role}`}
                      className={cn(buttonVariants({ variant: "outline" }), "mt-7 w-full sm:w-fit")}
                    >
                      {account.submitLabel}
                      <ArrowRight aria-hidden="true" />
                    </Link>
                  </li>
                );
              })}
            </ul>
            <p className="mt-6 text-sm text-muted-foreground">
              데모 데이터는 매일 <span className="font-mono tabular-nums">04:00</span>에 처음 상태로 돌아갑니다.
            </p>
          </div>
        </section>

        <section className="py-20 lg:py-28">
          <div className={container}>
            <h2 className={sectionTitle}>답장이 늦거나 엇갈리지 않도록</h2>
            <ul className="mt-10 grid gap-x-10 gap-y-12 md:grid-cols-3">
              {details.map(({ icon: Icon, title, text, sample }) => (
                <li key={title} className="flex flex-col gap-4">
                  <Icon className="size-5 text-primary" aria-hidden="true" />
                  <div>
                    <h3 className="text-base font-semibold">{title}</h3>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">{text}</p>
                  </div>
                  <div className="mt-auto rounded-lg border border-border bg-card p-4" aria-hidden="true">
                    {sample}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="faq" className="scroll-mt-20 border-t border-border py-20 lg:py-28">
          <div className={cn(container, "grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]")}>
            <h2 className={sectionTitle}>자주 묻는 질문</h2>
            <div className="divide-y divide-border border-y border-border">
              {questions.map((question) => (
                <details key={question.title} className="group">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-base font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
                    {question.title}
                    <ChevronDown className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
                  </summary>
                  <p className="pb-5 text-sm leading-7 text-muted-foreground">{question.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="border-t border-border bg-card py-16 lg:py-20">
          <div className={cn(container, "flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between")}>
            <h2 className={sectionTitle}>설명보다 한 번 눌러 보는 게 빠릅니다.</h2>
            <div className="flex flex-wrap items-center gap-3">
              <DemoLink />
              <Link href="/signup" className={cn(buttonVariants({ variant: "ghost", size: "lg" }), "h-11 dark:bg-transparent")}>
                새 계정 만들기
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border py-10">
        <div className={cn(container, "flex flex-col gap-6 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between")}>
          <div className="grid gap-2">
            <Link href="/" aria-label="SupportFlow 홈" className="w-fit text-foreground">
              <Brand />
            </Link>
            <p>B2B 지원팀을 위한 문의 관리 · AI는 제안하고 사람이 확정합니다.</p>
          </div>
          <nav aria-label="하단 메뉴" className="flex gap-6">
            <a href="#product" className="hover:text-foreground">제품 화면</a>
            <a href="#faq" className="hover:text-foreground">FAQ</a>
            <Link href="/login" className="hover:text-foreground">로그인</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
