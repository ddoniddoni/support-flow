import { expect, test } from "@playwright/test";

import { openFirstTicket, signInAs } from "./helpers";

test.describe("public pages", () => {
  test("landing page leads to the demo login", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("답장은 사람이 보냅니다");
    await page.goto("/login");
    await expect(page.getByRole("group", { name: "데모 역할 선택" })).toBeVisible();
  });

  test("hero workbench only sends a draft after a person confirms it", async ({ page }) => {
    await page.goto("/");
    const bench = page.getByRole("figure", { name: "문의 작업대 미리 체험" });
    await expect(bench.getByText("AI 제안", { exact: true })).toBeVisible();
    await expect(bench.getByRole("button", { name: "고객에게 보내기" })).toHaveCount(0);

    await bench.getByRole("button", { name: "확인하기" }).click();
    await expect(bench.getByText("확인됨 · 김상담")).toBeVisible();
    // Focus stays on the single action button so the flow works from the keyboard.
    await expect(bench.getByRole("button", { name: "고객에게 보내기" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(bench.getByText("AI 초안 · 상담원 확인 후 전송")).toBeVisible();
    await expect(bench.getByText("답변 완료")).toBeVisible();
  });

  test("role cards open the login with that demo account selected", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "상담원으로 체험하기" }).click();
    await expect(page).toHaveURL(/\/login\?demo=agent/);
    await expect(page.getByRole("button", { name: "상담원 데모 계정 선택" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByLabel("이메일")).toHaveValue("agent@test.com");
  });
});

test.describe("customer", () => {
  test.beforeEach(async ({ page }) => {
    await signInAs(page, "customer");
  });

  test("lands on the intake form", async ({ page }) => {
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByLabel("제목")).toBeVisible();
  });

  test("cannot open the AI review queue", async ({ page }) => {
    await page.goto("/tickets/ai-review");
    await expect(page.getByText("AI 검토 화면에 접근할 수 없습니다")).toBeVisible();
  });

  test("never sees AI analysis or internal notes on own tickets", async ({ page }) => {
    await page.goto("/tickets");
    if (!(await openFirstTicket(page))) test.skip(true, "demo customer has no tickets");

    const main = page.locator("main");
    await expect(main).not.toContainText("AI 요약");
    await expect(main).not.toContainText("내부 메모");
    await expect(main).not.toContainText("신뢰도");
  });
});

test.describe("agent", () => {
  test.beforeEach(async ({ page }) => {
    await signInAs(page, "agent");
  });

  test("works from the assigned inbox and ticket detail", async ({ page }) => {
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await openFirstTicket(page), "demo agent should have an assigned ticket").toBe(true);
    await expect(page.locator("main")).toContainText("내부 메모");
  });

  test("switches the composer between customer reply and internal note", async ({ page }) => {
    expect(await openFirstTicket(page), "demo agent should have an assigned ticket").toBe(true);
    await expect(page.getByRole("heading", { name: "처리 기록" })).toBeVisible();
    await expect(page.locator("#reply-content")).toBeVisible();
    await page.getByRole("tab", { name: /내부 메모/ }).click();
    await expect(page.locator("#internal-note-content")).toBeVisible();
    await expect(page.locator("#reply-content")).toBeHidden();
    await expect(page.getByRole("tab", { name: /^AI/ })).toBeVisible();
  });

  test("moves around with the command palette and shortcuts", async ({ page }) => {
    const input = page.getByRole("combobox", { name: /문의 번호/ });
    // The shortcut listener attaches on hydration; retry until the palette answers.
    await expect(async () => {
      await page.keyboard.press("ControlOrMeta+k");
      await expect(input).toBeFocused({ timeout: 1000 });
    }).toPass({ timeout: 15000 });
    await input.fill("AI 검토");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/tickets\/ai-review/);

    await page.goto("/tickets");
    expect(await openFirstTicket(page), "demo agent should have an assigned ticket").toBe(true);
    await expect(page.locator("#reply-content")).toBeVisible();
    await page.locator("h1").click();
    await page.keyboard.press("n");
    await expect(page.locator("#internal-note-content")).toBeFocused();
  });

  test("opens the AI review queue", async ({ page }) => {
    await page.goto("/tickets/ai-review");
    await expect(page.getByRole("heading", { level: 1, name: /AI 검토/ })).toBeVisible();
  });
});

test.describe("admin", () => {
  test.beforeEach(async ({ page }) => {
    await signInAs(page, "admin");
  });

  test("sees the operations dashboard", async ({ page }) => {
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("shows the seven-day trend with a table view", async ({ page }) => {
    const trend = page.getByRole("region", { name: "최근 7일 접수 · 답변" });
    await expect(trend).toBeVisible();
    await expect(page.getByRole("region", { name: "문의 분포" })).toBeVisible();

    await trend.getByRole("button", { name: "표로 보기" }).click();
    const table = trend.getByRole("table", { name: "최근 7일 날짜별 접수 및 답변 건수" });
    await expect(table.getByRole("row")).toHaveCount(8);
    await expect(trend.getByRole("button", { name: "차트로 보기" })).toHaveAttribute("aria-pressed", "true");
  });

  test("redirects the retired flow board to reports", async ({ page }) => {
    await page.goto("/flow-board");
    await expect(page).toHaveURL(/\/reports$/);
    await expect(page.getByRole("heading", { name: "운영 리포트" })).toBeVisible();
  });

  test("opens a ticket from the inbox", async ({ page }) => {
    await page.goto("/tickets");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await openFirstTicket(page), "admin inbox should list tickets").toBe(true);
  });

  test("narrows the inbox with views and filter chips", async ({ page }) => {
    await page.goto("/tickets");
    const views = page.getByRole("navigation", { name: "문의 보기" });
    await expect(views.getByRole("link", { name: /미배정/ })).toBeVisible();

    await views.getByRole("link", { name: /답변 대기/ }).click();
    await expect(page).toHaveURL(/status=answer_pending/);
    await expect(views.getByRole("link", { name: /답변 대기/ })).toHaveAttribute("aria-current", "page");

    await page.getByRole("button", { name: "필터" }).click();
    await page.getByRole("group", { name: "우선순위" }).getByRole("button", { name: "긴급" }).click();
    await expect(page).toHaveURL(/priority=urgent/);
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "우선순위: 긴급 필터 제거" }).click();
    await expect(page).not.toHaveURL(/priority=/);
  });

  test("reviews AI output in the workbench without leaving the page", async ({ page }) => {
    await page.goto("/tickets/ai-review");
    const list = page.getByRole("list", { name: "검토 대기 목록" });
    const empty = page.getByText(/검토할 AI 판단이 (없|모두)/);
    await expect(list.or(empty)).toBeVisible();
    if (await empty.isVisible()) test.skip(true, "no AI output waits for review");

    await expect(page.locator("#review-detail-title")).toBeVisible();
    await expect(page.getByRole("heading", { name: "AI 제안과 현재 값" })).toBeVisible();
    await expect(page.getByRole("button", { name: /AI 판단 확인/ })).toBeEnabled();
    // Opening and cancelling the exclude dialog writes nothing.
    await page.keyboard.press("x");
    await expect(page.getByText("이 AI 분석을 제외할까요?")).toBeVisible();
    await page.getByRole("button", { name: "취소", exact: true }).click();
  });

  test("compares agent workload on one scale and sends the old admin home to the dashboard", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/dashboard$/);

    await page.goto("/admin/agents");
    await expect(page.getByRole("heading", { level: 1, name: "상담원 현황" })).toBeVisible();
    await expect(page.getByRole("list", { name: "막대 범례" })).toContainText("긴급");
    const rows = page.getByRole("listitem").filter({ hasText: "이번 주 완료" });
    const empty = page.getByText("등록된 상담원이 없습니다");
    await expect(rows.first().or(empty)).toBeVisible();
    // Times are 24-hour, never 오전/오후.
    await expect(page.locator("main")).not.toContainText(/오전|오후/);
  });

  test("opens admin-only user management", async ({ page }) => {
    await page.goto("/admin/users");
    await expect(page).toHaveURL(/\/admin\/users/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });
});
