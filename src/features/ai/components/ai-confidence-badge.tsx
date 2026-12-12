import { AIConfidenceChip } from "@/components/common/domain-badges";

/** Kept as a named export for existing call sites; renders the dashed AI chip. */
export function AIConfidenceBadge({ confidence }: { confidence: number }) {
  return <AIConfidenceChip confidence={confidence} />;
}
