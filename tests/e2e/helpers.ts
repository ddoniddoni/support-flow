import { expect, type Page } from "@playwright/test";

import { demoAccounts } from "../../src/features/demo/demo-accounts";

type DemoRole = (typeof demoAccounts)[number]["role"];

const landingPathByRole: Record<DemoRole, RegExp> = {
  customer: /\/tickets\/new$/,
  agent: /\/tickets$/,
  admin: /\/dashboard$/,
};

export async function signInAs(page: Page, role: DemoRole) {
  const account = demoAccounts.find((item) => item.role === role);
  if (!account) throw new Error(`Unknown demo role: ${role}`);

  await page.goto("/login");
  await page.getByRole("button", { name: `${account.label} 데모 계정 선택` }).click();
  await page.getByRole("button", { name: account.submitLabel }).click();
  await expect(page).toHaveURL(landingPathByRole[role]);
}

/** Opens the first ticket in the current list, or returns false when the list is empty. */
export async function openFirstTicket(page: Page) {
  const firstTicketLink = page
    .locator('main a[href^="/tickets/"]:not([href^="/tickets/new"]):not([href^="/tickets/ai-review"])')
    .locator("visible=true")
    .first();
  try {
    // The list is fetched on the client, so give it time to render.
    await firstTicketLink.waitFor({ state: "visible", timeout: 10_000 });
  } catch {
    return false;
  }

  await firstTicketLink.click();
  await expect(page).toHaveURL(/\/tickets\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  return true;
}
