/**
 * Single-key shortcuts must not fire while someone is typing, holds a modifier,
 * or has a dialog open (the dialog owns the keyboard then).
 */
export function isShortcutBlocked(event: KeyboardEvent) {
  const target = event.target as HTMLElement | null;
  if (event.metaKey || event.ctrlKey || event.altKey) return true;
  if (target?.closest("input, textarea, select, [contenteditable='true'], [role='dialog'], [role='alertdialog']")) return true;
  return Boolean(document.querySelector("[role='dialog'][data-open], [role='alertdialog'][data-open]"));
}
