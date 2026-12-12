import { AlertCircle } from "lucide-react";

import { Button } from "@/components/ui/button";

/** Load failure with a way forward: what failed, what to check, and a retry. */
export function ErrorState({
  title,
  description = "네트워크 연결을 확인한 뒤 다시 시도해 주세요.",
  onRetry,
  retrying = false,
}: {
  title: string;
  description?: string;
  onRetry?: () => void;
  retrying?: boolean;
}) {
  return (
    <div role="alert" className="flex flex-wrap items-start gap-3 rounded-xl border border-danger-line bg-danger-soft p-4 text-sm text-danger">
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="font-medium">{title}</p>
        <p className="mt-1">{description}</p>
      </div>
      {onRetry ? (
        <Button size="sm" variant="outline" disabled={retrying} onClick={onRetry}>
          {retrying ? "불러오는 중…" : "다시 시도"}
        </Button>
      ) : null}
    </div>
  );
}
