import { redirect } from "next/navigation";

// Automations and integrations now live on one "운영 규칙" page.
export default function AutomationsPage() {
  redirect("/settings/rules");
}
