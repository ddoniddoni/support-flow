"use client";

import { useEffect, useRef } from "react";

/**
 * A tiny in-page channel so global UI (command palette, shortcuts) can ask the page
 * that is currently open to do something, without sharing state between them.
 */
export type WorkspaceCommand =
  | { type: "open-palette" }
  | { type: "open-shortcuts" }
  | { type: "compose"; mode: "reply" | "note" }
  | { type: "open-panel"; tab: "work" | "ai" | "customer"; focus?: "status" };

const eventName = "supportflow:command";

export function dispatchWorkspaceCommand(command: WorkspaceCommand) {
  window.dispatchEvent(new CustomEvent<WorkspaceCommand>(eventName, { detail: command }));
}

export function useWorkspaceCommand(handler: (command: WorkspaceCommand) => void) {
  const latest = useRef(handler);
  useEffect(() => {
    latest.current = handler;
  });
  useEffect(() => {
    function listener(event: Event) {
      latest.current((event as CustomEvent<WorkspaceCommand>).detail);
    }
    window.addEventListener(eventName, listener);
    return () => window.removeEventListener(eventName, listener);
  }, []);
}
