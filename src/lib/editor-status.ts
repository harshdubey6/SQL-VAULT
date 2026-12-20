"use client";

import { useSyncExternalStore } from "react";

export type SaveState = "idle" | "saving" | "saved" | "error";

export type EditorStatus = {
  queryId: string;
  line: number;
  col: number;
  lines: number;
  chars: number;
  selected: number;
  dirty: boolean;
  saveState: SaveState;
  updatedAt: string;
};

/** Tiny external store: the active editor writes, the status bar reads. Keeps keystrokes from re-rendering the workspace. */
let current: EditorStatus | null = null;
const listeners = new Set<() => void>();

export function setEditorStatus(next: EditorStatus | null) {
  if (
    current === next ||
    (current && next && (Object.keys(next) as (keyof EditorStatus)[]).every((k) => current![k] === next[k]))
  )
    return;
  current = next;
  for (const l of listeners) l();
}

export function clearEditorStatus(queryId: string) {
  if (current?.queryId === queryId) setEditorStatus(null);
}

export function useEditorStatus() {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => current,
    () => null,
  );
}
