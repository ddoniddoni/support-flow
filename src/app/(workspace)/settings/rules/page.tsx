import { requireServerRole } from "@/features/auth/api/server-auth";
import { getAIConfidenceReviewThreshold } from "@/features/ai/utils/ai-review-rules";
import { OperationsRulesView } from "@/features/operations/components/operations-rules-view";
import { hasSupabaseEnv } from "@/lib/env";
import { hasSupabaseServiceRoleKey } from "@/lib/supabase/service-role";

export default async function OperationsRulesPage() {
  const profile = await requireServerRole(["admin", "agent"]);
  const provider = process.env.AI_PROVIDER?.trim() || "mock";

  return (
    <OperationsRulesView
      canViewServiceSettings={profile.role === "admin"}
      autoAnalysisEnabled={hasSupabaseServiceRoleKey() && provider === "mock"}
      databaseConfigured={hasSupabaseEnv()}
      provider={provider}
      threshold={getAIConfidenceReviewThreshold()}
    />
  );
}
