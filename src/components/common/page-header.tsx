import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

const shellWidths = {
  /** Analysis and settings screens. */
  default: "max-w-[1360px]",
  /** Work lists that need every column (inbox, AI review, reports). */
  wide: "max-w-[1600px]",
} as const;

/**
 * Page frame for workspace screens. Every page shares the same left edge and
 * padding, so the title does not jump when moving between menu items. Narrow
 * content (forms, rule lists) limits itself inside the frame instead of
 * centering a narrower frame.
 */
export function PageShell({
  width = "default",
  className,
  children,
}: {
  width?: keyof typeof shellWidths;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("mx-auto grid w-full content-start gap-6 px-4 py-6 sm:px-6 lg:px-8", shellWidths[width], className)}>
      {children}
    </div>
  );
}

/** Title, one-line purpose and the page's main actions. */
export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold text-foreground">{title}</h1>
        {description ? <p className="mt-1 max-w-3xl text-sm leading-6 text-muted-foreground">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}
