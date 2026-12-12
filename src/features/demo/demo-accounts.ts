import type { Role } from "@/types/domain";

// Intentionally public demo credentials, also documented in README.md.
// Never put personal accounts or privileged API keys in this catalog.
export const demoAccounts = [
  {
    role: "customer",
    label: "고객",
    email: "customer@test.com",
    password: "11111111",
    description: "문의 등록과 답변 확인",
    submitLabel: "고객으로 체험하기",
  },
  {
    role: "agent",
    label: "상담원",
    email: "agent@test.com",
    password: "11111111",
    description: "배정된 문의와 AI 답변 검토",
    submitLabel: "상담원으로 체험하기",
  },
  {
    role: "admin",
    label: "관리자",
    email: "admin@test.com",
    password: "11111111",
    description: "문의 배정과 전체 운영 관리",
    submitLabel: "관리자로 체험하기",
  },
] as const satisfies readonly {
  role: Role;
  label: string;
  email: string;
  password: string;
  description: string;
  submitLabel: string;
}[];
export function getDemoAccount(role: Role | null) {
  return demoAccounts.find((account) => account.role === role);
}
export function isDemoProfile(profile: { email: string; role: Role }) {
  return demoAccounts.some(
    (account) =>
      account.email === profile.email.toLowerCase() &&
      account.role === profile.role,
  );
}
