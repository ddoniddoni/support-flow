"use client";

import { useSyncExternalStore } from "react";

const desktopQuery = "(min-width: 1280px)";

function subscribe(onChange: () => void) {
  const media = window.matchMedia(desktopQuery);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

/**
 * True at the xl breakpoint, where side panels sit beside the main column instead of in a sheet.
 * Only use it in components that render after client data loads (the server snapshot assumes desktop).
 */
export function useIsDesktop() {
  return useSyncExternalStore(subscribe, () => window.matchMedia(desktopQuery).matches, () => true);
}
