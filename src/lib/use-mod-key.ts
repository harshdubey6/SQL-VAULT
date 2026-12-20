"use client";

import { useSyncExternalStore } from "react";

const noop = () => () => {};

/** "⌘" on Apple devices, "Ctrl" elsewhere. SSR-safe. */
export function useModKey() {
  return useSyncExternalStore(
    noop,
    () => (/Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl"),
    () => "Ctrl",
  );
}
